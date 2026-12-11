using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using System.Security.Claims;

namespace Api.Controllers;

public sealed class VendaItemInput
{
    public int codProd { get; set; }
    public decimal quantidade { get; set; }
    public decimal valorUnitario { get; set; }
    public decimal desconto { get; set; }
}

public sealed class VendaInput
{
    public int codCliente { get; set; }
    public int codFormaPagamento { get; set; }
    public List<VendaItemInput> itens { get; set; } = [];
}

[ApiController]
[Route("api/[controller]")]
public sealed class VendasController(MySqlConnection connection) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult> Listar(CancellationToken cancellationToken)
    {
        await connection.OpenAsync(cancellationToken);
        await GarantirTabelas(cancellationToken);
        var vendas = new List<object>();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT v.id, v.codCliente, c.cliente, v.codFormaPagamento, fp.formaPagamento,
                   v.dataVenda, v.criado_em,
                   COALESCE(SUM(i.quantidade * i.valorUnitario - i.desconto), 0) AS total
            FROM vendas v
            INNER JOIN clientes c ON c.codCliente = v.codCliente
            LEFT JOIN formas_pagamento fp ON fp.codFormaPagamento = v.codFormaPagamento
            LEFT JOIN vendas_itens i ON i.vendaId = v.id
            GROUP BY v.id, v.codCliente, c.cliente, v.codFormaPagamento, fp.formaPagamento, v.dataVenda, v.criado_em
            ORDER BY v.criado_em DESC
            """;
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
            vendas.Add(new {
                id = reader.GetInt32("id"),
                codCliente = reader.GetInt32("codCliente"), cliente = reader.GetString("cliente"),
                codFormaPagamento = reader.IsDBNull(reader.GetOrdinal("codFormaPagamento")) ? (int?)null : reader.GetInt32("codFormaPagamento"),
                formaPagamento = reader.IsDBNull(reader.GetOrdinal("formaPagamento")) ? null : reader.GetString("formaPagamento"),
                dataVenda = DateOnly.FromDateTime(reader.GetDateTime("dataVenda")),
                criado_em = reader.GetDateTime("criado_em"), total = reader.GetDecimal("total")
            });
        return Ok(vendas);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult> Buscar(int id, CancellationToken cancellationToken)
    {
        await connection.OpenAsync(cancellationToken);
        await GarantirTabelas(cancellationToken);
        var itens = new List<object>();
        await using (var command = connection.CreateCommand())
        {
            command.CommandText = """
                SELECT i.codProd, p.produto, i.quantidade, i.valorUnitario, i.desconto, i.custoUnitario
                FROM vendas_itens i INNER JOIN produtos p ON p.codProd = i.codProd
                WHERE i.vendaId = @id ORDER BY i.codProd
                """;
            command.Parameters.AddWithValue("@id", id);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
                itens.Add(new {
                    codProd = reader.GetInt32("codProd"), produto = reader.GetString("produto"),
                    quantidade = reader.GetDecimal("quantidade"), valorUnitario = reader.GetDecimal("valorUnitario"),
                    desconto = reader.GetDecimal("desconto"), custoUnitario = reader.GetDecimal("custoUnitario")
                });
        }
        await using (var command = connection.CreateCommand())
        {
            command.CommandText = "SELECT v.id, v.codCliente, c.cliente, v.codFormaPagamento, fp.formaPagamento, v.dataVenda FROM vendas v INNER JOIN clientes c ON c.codCliente = v.codCliente LEFT JOIN formas_pagamento fp ON fp.codFormaPagamento = v.codFormaPagamento WHERE v.id = @id";
            command.Parameters.AddWithValue("@id", id);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken)) return NotFound();
            return Ok(new {
                id,
                codCliente = reader.GetInt32("codCliente"), cliente = reader.GetString("cliente"),
                codFormaPagamento = reader.IsDBNull(reader.GetOrdinal("codFormaPagamento")) ? (int?)null : reader.GetInt32("codFormaPagamento"),
                formaPagamento = reader.IsDBNull(reader.GetOrdinal("formaPagamento")) ? null : reader.GetString("formaPagamento"),
                dataVenda = DateOnly.FromDateTime(reader.GetDateTime("dataVenda")), itens
            });
        }
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult> Criar([FromBody] VendaInput dto, CancellationToken cancellationToken)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var usuarioId) || usuarioId <= 0)
            return Unauthorized("Sessão inválida ou expirada.");
        if (dto.codCliente <= 0 || dto.codFormaPagamento <= 0)
            return BadRequest("Cliente e forma de pagamento são obrigatórios.");
        if (dto.itens.Count == 0 || dto.itens.GroupBy(i => i.codProd).Any(g => g.Count() > 1) ||
            dto.itens.Any(i => i.codProd <= 0 || i.quantidade <= 0 || i.quantidade != Math.Round(i.quantidade, 2) || i.valorUnitario < 0 || i.desconto < 0 || i.desconto > i.quantidade * i.valorUnitario))
            return BadRequest("Informe produtos distintos com quantidade (até duas casas decimais), valor e desconto válidos.");

        await connection.OpenAsync(cancellationToken);
        await GarantirTabelas(cancellationToken);
        await EstoqueSchema.GarantirMovimentacoes(connection, cancellationToken);
        await using (var verificarForma = connection.CreateCommand())
        {
            verificarForma.CommandText = "SELECT COUNT(*) FROM formas_pagamento WHERE codFormaPagamento = @forma";
            verificarForma.Parameters.AddWithValue("@forma", dto.codFormaPagamento);
            if (Convert.ToInt32(await verificarForma.ExecuteScalarAsync(cancellationToken)) == 0)
                return BadRequest("Forma de pagamento não encontrada.");
        }
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken);
        try
        {
            await using var venda = connection.CreateCommand();
            venda.Transaction = transaction;
            venda.CommandText = "INSERT INTO vendas (codCliente, codFormaPagamento, dataVenda, codUsuario) VALUES (@cliente, @forma, @data, @usuario)";
            venda.Parameters.AddWithValue("@cliente", dto.codCliente);
            venda.Parameters.AddWithValue("@forma", dto.codFormaPagamento);
            venda.Parameters.AddWithValue("@data", DateOnly.FromDateTime(DateTime.Today));
            venda.Parameters.AddWithValue("@usuario", usuarioId);
            await venda.ExecuteNonQueryAsync(cancellationToken);
            var vendaId = checked((int)venda.LastInsertedId);

            foreach (var item in dto.itens.OrderBy(i => i.codProd))
            {
                decimal saldoAnterior, custoUnitario;
                await using (var produto = connection.CreateCommand())
                {
                    produto.Transaction = transaction;
                    produto.CommandText = "SELECT COALESCE(saldoProd, 0), COALESCE(custoMedioProd, precoCompra, 0) FROM produtos WHERE codProd = @produto FOR UPDATE";
                    produto.Parameters.AddWithValue("@produto", item.codProd);
                    await using var reader = await produto.ExecuteReaderAsync(cancellationToken);
                    if (!await reader.ReadAsync(cancellationToken))
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        return BadRequest($"Produto {item.codProd} não encontrado.");
                    }
                    saldoAnterior = reader.GetDecimal(0);
                    custoUnitario = reader.GetDecimal(1);
                }
                if (saldoAnterior < item.quantidade)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return Conflict($"Saldo insuficiente para o produto {item.codProd}.");
                }
                var saldoAtual = saldoAnterior - item.quantidade;
                await using (var vendaItem = connection.CreateCommand())
                {
                    vendaItem.Transaction = transaction;
                    vendaItem.CommandText = "INSERT INTO vendas_itens (vendaId, codProd, quantidade, valorUnitario, desconto, custoUnitario) VALUES (@venda, @produto, @quantidade, @valor, @desconto, @custo)";
                    vendaItem.Parameters.AddWithValue("@venda", vendaId);
                    vendaItem.Parameters.AddWithValue("@produto", item.codProd);
                    vendaItem.Parameters.AddWithValue("@quantidade", item.quantidade);
                    vendaItem.Parameters.AddWithValue("@valor", item.valorUnitario);
                    vendaItem.Parameters.AddWithValue("@desconto", item.desconto);
                    vendaItem.Parameters.AddWithValue("@custo", custoUnitario);
                    await vendaItem.ExecuteNonQueryAsync(cancellationToken);
                }
                await using (var atualizar = connection.CreateCommand())
                {
                    atualizar.Transaction = transaction;
                    atualizar.CommandText = "UPDATE produtos SET saldoProd = @saldo WHERE codProd = @produto";
                    atualizar.Parameters.AddWithValue("@saldo", saldoAtual);
                    atualizar.Parameters.AddWithValue("@produto", item.codProd);
                    await atualizar.ExecuteNonQueryAsync(cancellationToken);
                }
                await using (var movimento = connection.CreateCommand())
                {
                    movimento.Transaction = transaction;
                    movimento.CommandText = "INSERT INTO movimentacoes (codProd, codUsuario, tipo, quantidade, saldoAnterior, saldoAtual, motivo) VALUES (@produto, @usuario, 'Saida', @quantidade, @anterior, @atual, @motivo)";
                    movimento.Parameters.AddWithValue("@produto", item.codProd);
                    movimento.Parameters.AddWithValue("@usuario", usuarioId);
                    movimento.Parameters.AddWithValue("@quantidade", item.quantidade);
                    movimento.Parameters.AddWithValue("@anterior", saldoAnterior);
                    movimento.Parameters.AddWithValue("@atual", saldoAtual);
                    movimento.Parameters.AddWithValue("@motivo", $"Venda interna #{vendaId}");
                    await movimento.ExecuteNonQueryAsync(cancellationToken);
                }
            }
            await transaction.CommitAsync(cancellationToken);
            return CreatedAtAction(nameof(Buscar), new { id = vendaId }, new { id = vendaId });
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            await transaction.RollbackAsync(cancellationToken);
            return Conflict("Esta venda não pôde ser registrada. Tente novamente.");
        }
        catch (MySqlException ex) when (ex.Number == 1452)
        {
            await transaction.RollbackAsync(cancellationToken);
            return BadRequest("Cliente, forma de pagamento ou produto inválido.");
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private async Task GarantirTabelas(CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = """
            CREATE TABLE IF NOT EXISTS vendas (
              id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
              numero INT NULL, serie INT NULL, modelo INT NULL,
              codCliente INT NOT NULL, codFormaPagamento INT NULL, dataVenda DATE NOT NULL, codUsuario INT NOT NULL,
              criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              UNIQUE KEY uk_venda_nota (numero, serie, modelo),
              FOREIGN KEY (codCliente) REFERENCES clientes(codCliente),
              FOREIGN KEY (codFormaPagamento) REFERENCES formas_pagamento(codFormaPagamento),
              FOREIGN KEY (codUsuario) REFERENCES usuarios(codUsuario)
            )
            """;
        await command.ExecuteNonQueryAsync(cancellationToken);
        command.CommandText = """
            SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendas' AND COLUMN_NAME = 'codFormaPagamento'
            """;
        if (Convert.ToInt32(await command.ExecuteScalarAsync(cancellationToken)) == 0)
        {
            command.CommandText = "ALTER TABLE vendas ADD COLUMN codFormaPagamento INT NULL AFTER codCliente";
            await command.ExecuteNonQueryAsync(cancellationToken);
        }
        command.CommandText = """
            SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendas'
              AND COLUMN_NAME IN ('numero', 'serie', 'modelo') AND IS_NULLABLE = 'NO'
            """;
        if (Convert.ToInt32(await command.ExecuteScalarAsync(cancellationToken)) > 0)
        {
            command.CommandText = "ALTER TABLE vendas MODIFY numero INT NULL, MODIFY serie INT NULL, MODIFY modelo INT NULL";
            await command.ExecuteNonQueryAsync(cancellationToken);
        }
        command.CommandText = """
            CREATE TABLE IF NOT EXISTS vendas_itens (
              vendaId INT NOT NULL, codProd INT NOT NULL,
              quantidade DECIMAL(12,3) NOT NULL, valorUnitario DECIMAL(12,2) NOT NULL,
              desconto DECIMAL(12,2) NOT NULL DEFAULT 0, custoUnitario DECIMAL(12,2) NOT NULL,
              PRIMARY KEY (vendaId, codProd),
              FOREIGN KEY (vendaId) REFERENCES vendas(id),
              FOREIGN KEY (codProd) REFERENCES produtos(codProd)
            )
            """;
        await command.ExecuteNonQueryAsync(cancellationToken);
    }
}
