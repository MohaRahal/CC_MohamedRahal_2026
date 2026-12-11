using Api.DTOs;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using System.Security.Claims;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ComprasController : ControllerBase
{
    private readonly MySqlConnection _connection;

    public ComprasController(MySqlConnection connection) => _connection = connection;

    [HttpGet]
    public async Task<ActionResult<List<CompraReadDto>>> Listar(CancellationToken cancellationToken)
    {
        var compras = new List<CompraReadDto>();
        await _connection.OpenAsync(cancellationToken);
        await GarantirTabelaItens(cancellationToken);

        await using var command = _connection.CreateCommand();
        command.CommandText = $"""
            {SelectCompra}
            ORDER BY c.dataEntNfe DESC, c.criado_em DESC
            """;

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) compras.Add(MapearCompra(reader));
        return Ok(compras);
    }

    [HttpGet("verificar")]
    public async Task<ActionResult> VerificarChaveNfe(
        [FromQuery] long numNfe,
        [FromQuery] long serie,
        [FromQuery] long modelo,
        [FromQuery] long codForn,
        CancellationToken cancellationToken)
    {
        if (numNfe <= 0 || numNfe > 999999999)
            return BadRequest("O número da NF-e deve conter entre 1 e 9 dígitos.");
        if (serie <= 0 || serie > int.MaxValue || modelo <= 0 || modelo > int.MaxValue)
            return BadRequest("Série e modelo fiscal devem ser números válidos maiores que zero.");
        if (codForn <= 0 || codForn > int.MaxValue)
            return BadRequest("Selecione um fornecedor válido.");

        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = """
            SELECT 1
            FROM compras c
            WHERE c.numNfe = @numNfe AND c.serie = @serie
              AND c.modelo = @modelo AND c.codForn = @codForn
            LIMIT 1
            """;
        command.Parameters.AddWithValue("@numNfe", numNfe);
        command.Parameters.AddWithValue("@serie", serie);
        command.Parameters.AddWithValue("@modelo", modelo);
        command.Parameters.AddWithValue("@codForn", codForn);

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            return Ok(new { existe = false });

        return Ok(new { existe = true });
    }

    [HttpGet("{numNfe:int}/{serie:int}/{modelo:int}/{codForn:int}")]
    public async Task<ActionResult<CompraReadDto>> Buscar(
        int numNfe, int serie, int modelo, int codForn, CancellationToken cancellationToken)
    {
        await _connection.OpenAsync(cancellationToken);
        await GarantirTabelaItens(cancellationToken);
        CompraReadDto? compra;

        await using (var command = _connection.CreateCommand())
        {
            command.CommandText = $"""
                {SelectCompra}
                WHERE c.numNfe = @numNfe AND c.serie = @serie
                  AND c.modelo = @modelo AND c.codForn = @codForn
                """;
            AdicionarChave(command, numNfe, serie, modelo, codForn);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            if (!await reader.ReadAsync(cancellationToken)) return NotFound();
            compra = MapearCompra(reader);
        }

        await using (var command = _connection.CreateCommand())
        {
            command.CommandText = """
                SELECT cp.numParcela, cp.vencimentoParcela, cp.valorParcela,
                       cp.codFormaPagamento, fp.formaPagamento
                FROM contas_pagar cp
                INNER JOIN formas_pagamento fp ON fp.codFormaPagamento = cp.codFormaPagamento
                WHERE cp.numNfe = @numNfe AND cp.serie = @serie
                  AND cp.modelo = @modelo AND cp.codForn = @codForn
                ORDER BY cp.numParcela
                """;
            AdicionarChave(command, numNfe, serie, modelo, codForn);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                compra.parcelas.Add(new ContaPagarDto
                {
                    numParcela = reader.GetInt32("numParcela"),
                    vencimentoParcela = DateOnly.FromDateTime(reader.GetDateTime("vencimentoParcela")),
                    valorParcela = reader.GetDecimal("valorParcela"),
                    codFormaPagamento = reader.GetInt32("codFormaPagamento"),
                    formaPagamento = reader.GetString("formaPagamento")
                });
            }
        }

        await using (var command = _connection.CreateCommand())
        {
            command.CommandText = """
                SELECT ci.codProd, p.produto, ci.quantidade, ci.valorUnitario, ci.desconto,
                       ci.juros, ci.taxas,
                       (ci.quantidade * ci.valorUnitario) + ci.juros + ci.taxas - ci.desconto AS total
                FROM compras_itens ci
                INNER JOIN produtos p ON p.codProd = ci.codProd
                WHERE ci.numNfe = @numNfe AND ci.serie = @serie
                  AND ci.modelo = @modelo AND ci.codForn = @codForn
                ORDER BY p.produto
                """;
            AdicionarChave(command, numNfe, serie, modelo, codForn);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                compra.itens.Add(new CompraItemReadDto
                {
                    codProd = reader.GetInt32("codProd"),
                    produto = reader.GetString("produto"),
                    quantidade = reader.GetDecimal("quantidade"),
                    valorUnitario = reader.GetDecimal("valorUnitario"),
                    desconto = reader.GetDecimal("desconto"),
                    juros = reader.GetDecimal("juros"),
                    taxas = reader.GetDecimal("taxas"),
                    total = reader.GetDecimal("total")
                });
            }
        }

        return Ok(compra);
    }

    [HttpPost]
    public async Task<ActionResult> Criar([FromBody] CompraCreateDto dto, CancellationToken cancellationToken)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var usuarioId) || usuarioId <= 0)
            return Unauthorized("Sessão inválida ou expirada.");
        if (dto.itens.Count == 0)
            return BadRequest("Adicione ao menos um produto à compra.");
        if (dto.itens.Any(i => i.codProd <= 0 || i.quantidade <= 0 || i.quantidade != Math.Round(i.quantidade, 2) || i.valorUnitario < 0 ||
                               i.desconto < 0 || i.juros < 0 || i.taxas < 0 ||
                               i.desconto > i.quantidade * i.valorUnitario))
            return BadRequest("Todos os produtos devem ter quantidade (até duas casas decimais), valor e desconto válidos.");
        if (dto.itens.GroupBy(i => i.codProd).Any(g => g.Count() > 1))
            return BadRequest("O mesmo produto foi adicionado mais de uma vez.");
        if (new decimal?[] {
            dto.baseCalcIcms, dto.valorIcms, dto.baseCalcIcmsSub, dto.valorIcmsSub,
            dto.valorFreteNFe, dto.valorSeguroNFe, dto.descontoNFe, dto.outrasDespNfe,
            dto.valorIpi, dto.pesoBrutoVol, dto.pesoLiqVol
        }.Any(valor => valor is < 0))
            return BadRequest("Os valores da compra não podem ser negativos.");

        if (dto.numNfe <= 0 || dto.serie <= 0 || dto.modelo <= 0 || dto.codForn <= 0)
            return BadRequest("Nota, série, modelo e fornecedor são obrigatórios.");
        var hoje = DateOnly.FromDateTime(DateTime.Today);
        if (!dto.dataEmitNfe.HasValue || !dto.dataEntNfe.HasValue ||
            dto.dataEntNfe.Value < dto.dataEmitNfe.Value || dto.dataEntNfe.Value > hoje)
            return BadRequest("A data de entrada deve ser maior ou igual à emissão e menor ou igual à data atual.");
        if (dto.parcelas.Any(p => p.numParcela <= 0 || p.valorParcela <= 0 || p.codFormaPagamento <= 0))
            return BadRequest("Todas as parcelas devem ter número, valor e forma de pagamento válidos.");
        if (dto.parcelas.GroupBy(p => p.numParcela).Any(g => g.Count() > 1))
            return BadRequest("Existem números de parcela repetidos.");

        await _connection.OpenAsync(cancellationToken);
        await GarantirTabelaItens(cancellationToken);
        await EstoqueSchema.GarantirMovimentacoes(_connection, cancellationToken);
        await using var transaction = await _connection.BeginTransactionAsync(cancellationToken);

        try
        {
            await using (var verificar = _connection.CreateCommand())
            {
                verificar.Transaction = transaction;
                verificar.CommandText = """
                    SELECT COUNT(*) FROM compras
                    WHERE numNfe = @numNfe AND serie = @serie
                      AND modelo = @modelo AND codForn = @codForn
                    """;
                verificar.Parameters.AddWithValue("@numNfe", dto.numNfe);
                verificar.Parameters.AddWithValue("@serie", dto.serie);
                verificar.Parameters.AddWithValue("@modelo", dto.modelo);
                verificar.Parameters.AddWithValue("@codForn", dto.codForn);
                if (Convert.ToInt64(await verificar.ExecuteScalarAsync(cancellationToken)) > 0)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return Conflict("Já existe uma compra cadastrada com este número de NF-e, série, modelo fiscal e fornecedor.");
                }
            }

            await using (var command = _connection.CreateCommand())
            {
                command.Transaction = transaction;
                command.CommandText = """
                    INSERT INTO compras (
                        numNfe, serie, modelo, codForn, pagina, natOper, protAcesso,
                        dataProtAcesso, horaProtAcesso, chaveAcessoNFe, dataEmitNfe,
                        dataEntNfe, horaEntNFe, baseCalcIcms, valorIcms, baseCalcIcmsSub,
                        valorIcmsSub, valorFreteNFe, valorSeguroNFe, descontoNFe,
                        outrasDespNfe, valorIpi, codTransp, fretePorContaNFe, codVeic,
                        qtdadeVol, especieVol, marcaVol, numVol, pesoBrutoVol, pesoLiqVol,
                        infComp, codFormaPagamento, codCondPagamento
                    ) VALUES (
                        @numNfe, @serie, @modelo, @codForn, @pagina, @natOper, @protAcesso,
                        @dataProtAcesso, @horaProtAcesso, @chaveAcessoNFe, @dataEmitNfe,
                        @dataEntNfe, @horaEntNFe, @baseCalcIcms, @valorIcms, @baseCalcIcmsSub,
                        @valorIcmsSub, @valorFreteNFe, @valorSeguroNFe, @descontoNFe,
                        @outrasDespNfe, @valorIpi, @codTransp, @fretePorContaNFe, @codVeic,
                        @qtdadeVol, @especieVol, @marcaVol, @numVol, @pesoBrutoVol, @pesoLiqVol,
                        @infComp, @codFormaPagamento, @codCondPagamento
                    )
                    """;
                AdicionarParametros(command, dto);
                await command.ExecuteNonQueryAsync(cancellationToken);
            }

            foreach (var parcela in dto.parcelas)
            {
                await using var command = _connection.CreateCommand();
                command.Transaction = transaction;
                command.CommandText = """
                    INSERT INTO contas_pagar
                        (numNfe, serie, modelo, codForn, numParcela, vencimentoParcela, valorParcela, codFormaPagamento)
                    VALUES
                        (@numNfe, @serie, @modelo, @codForn, @numParcela, @vencimento, @valor, @forma)
                    """;
                AdicionarChave(command, dto.numNfe, dto.serie, dto.modelo, dto.codForn);
                command.Parameters.AddWithValue("@numParcela", parcela.numParcela);
                command.Parameters.AddWithValue("@vencimento", parcela.vencimentoParcela);
                command.Parameters.AddWithValue("@valor", parcela.valorParcela);
                command.Parameters.AddWithValue("@forma", parcela.codFormaPagamento);
                await command.ExecuteNonQueryAsync(cancellationToken);
            }

            foreach (var item in dto.itens.OrderBy(i => i.codProd))
            {
                decimal saldoAnterior;
                decimal custoAnterior;
                await using (var produto = _connection.CreateCommand())
                {
                    produto.Transaction = transaction;
                    produto.CommandText = "SELECT COALESCE(saldoProd, 0), COALESCE(custoMedioProd, precoCompra, 0) FROM produtos WHERE codProd = @codProd FOR UPDATE";
                    produto.Parameters.AddWithValue("@codProd", item.codProd);
                    await using var reader = await produto.ExecuteReaderAsync(cancellationToken);
                    if (!await reader.ReadAsync(cancellationToken))
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        return BadRequest($"Produto {item.codProd} não encontrado.");
                    }
                    saldoAnterior = reader.GetDecimal(0);
                    custoAnterior = reader.GetDecimal(1);
                }

                await using var command = _connection.CreateCommand();
                command.Transaction = transaction;
                command.CommandText = """
                    INSERT INTO compras_itens
                        (numNfe, serie, modelo, codForn, codProd, quantidade, valorUnitario, desconto, juros, taxas)
                    VALUES
                        (@numNfe, @serie, @modelo, @codForn, @codProd, @quantidade, @valorUnitario, @desconto, @juros, @taxas)
                    """;
                AdicionarChave(command, dto.numNfe, dto.serie, dto.modelo, dto.codForn);
                command.Parameters.AddWithValue("@codProd", item.codProd);
                command.Parameters.AddWithValue("@quantidade", item.quantidade);
                command.Parameters.AddWithValue("@valorUnitario", item.valorUnitario);
                command.Parameters.AddWithValue("@desconto", item.desconto);
                command.Parameters.AddWithValue("@juros", item.juros);
                command.Parameters.AddWithValue("@taxas", item.taxas);
                await command.ExecuteNonQueryAsync(cancellationToken);

                var saldoAtual = saldoAnterior + item.quantidade;
                var custoUnitario = item.valorUnitario - item.desconto / item.quantidade;
                var custoMedio = saldoAnterior > 0
                    ? Math.Round((saldoAnterior * custoAnterior + item.quantidade * custoUnitario) / saldoAtual, 2, MidpointRounding.AwayFromZero)
                    : Math.Round(custoUnitario, 2, MidpointRounding.AwayFromZero);

                await using (var atualizar = _connection.CreateCommand())
                {
                    atualizar.Transaction = transaction;
                    atualizar.CommandText = "UPDATE produtos SET saldoProd = @saldo, precoCompra = @preco, custoMedioProd = @custo WHERE codProd = @codProd";
                    atualizar.Parameters.AddWithValue("@saldo", saldoAtual);
                    atualizar.Parameters.AddWithValue("@preco", item.valorUnitario);
                    atualizar.Parameters.AddWithValue("@custo", custoMedio);
                    atualizar.Parameters.AddWithValue("@codProd", item.codProd);
                    await atualizar.ExecuteNonQueryAsync(cancellationToken);
                }

                await using (var movimentacao = _connection.CreateCommand())
                {
                    movimentacao.Transaction = transaction;
                    movimentacao.CommandText = """
                        INSERT INTO movimentacoes (codProd, codUsuario, tipo, quantidade, saldoAnterior, saldoAtual, motivo, numNfe, serie, modelo)
                        VALUES (@codProd, @codUsuario, 'Entrada', @quantidade, @saldoAnterior, @saldoAtual, @motivo, @numNfe, @serie, @modelo)
                        """;
                    movimentacao.Parameters.AddWithValue("@codProd", item.codProd);
                    movimentacao.Parameters.AddWithValue("@codUsuario", usuarioId);
                    movimentacao.Parameters.AddWithValue("@quantidade", item.quantidade);
                    movimentacao.Parameters.AddWithValue("@saldoAnterior", saldoAnterior);
                    movimentacao.Parameters.AddWithValue("@saldoAtual", saldoAtual);
                    movimentacao.Parameters.AddWithValue("@motivo", $"Compra NF-e {dto.numNfe}/{dto.serie}/{dto.modelo} - fornecedor {dto.codForn}");
                    movimentacao.Parameters.AddWithValue("@numNfe", dto.numNfe);
                    movimentacao.Parameters.AddWithValue("@serie", dto.serie);
                    movimentacao.Parameters.AddWithValue("@modelo", dto.modelo);
                    await movimentacao.ExecuteNonQueryAsync(cancellationToken);
                }
            }

            await transaction.CommitAsync(cancellationToken);
            return CreatedAtAction(nameof(Buscar), new { dto.numNfe, dto.serie, dto.modelo, dto.codForn }, null);
        }
        catch (MySqlException ex) when (ex.Number == 1062)
        {
            await transaction.RollbackAsync(cancellationToken);
            return Conflict("Já existe uma compra com esta nota, série, modelo e fornecedor.");
        }
        catch (MySqlException ex) when (ex.Number == 1452)
        {
            await transaction.RollbackAsync(cancellationToken);
            return BadRequest("Um dos cadastros vinculados não existe ou está inválido.");
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }

    [HttpDelete("{numNfe:int}/{serie:int}/{modelo:int}/{codForn:int}")]
    public async Task<ActionResult> Excluir(
        int numNfe, int serie, int modelo, int codForn, CancellationToken cancellationToken)
    {
        await _connection.OpenAsync(cancellationToken);
        await GarantirTabelaItens(cancellationToken);
        await EstoqueSchema.GarantirMovimentacoes(_connection, cancellationToken);
        await using var transaction = await _connection.BeginTransactionAsync(cancellationToken);

        await using (var movimentacoes = _connection.CreateCommand())
        {
            movimentacoes.Transaction = transaction;
            movimentacoes.CommandText = """
                SELECT COUNT(*) FROM movimentacoes
                WHERE tipo = 'Entrada' AND numNfe = @numNfe AND serie = @serie
                  AND modelo = @modelo AND motivo = @motivo
                """;
            AdicionarChave(movimentacoes, numNfe, serie, modelo, codForn);
            movimentacoes.Parameters.AddWithValue("@motivo", $"Compra NF-e {numNfe}/{serie}/{modelo} - fornecedor {codForn}");
            if (Convert.ToInt64(await movimentacoes.ExecuteScalarAsync(cancellationToken)) > 0)
            {
                await transaction.RollbackAsync(cancellationToken);
                return Conflict("Esta compra já movimentou o estoque e não pode ser excluída diretamente.");
            }
        }

        await using (var itens = _connection.CreateCommand())
        {
            itens.Transaction = transaction;
            itens.CommandText = """
                DELETE FROM compras_itens WHERE numNfe = @numNfe AND serie = @serie
                AND modelo = @modelo AND codForn = @codForn
                """;
            AdicionarChave(itens, numNfe, serie, modelo, codForn);
            await itens.ExecuteNonQueryAsync(cancellationToken);
        }

        await using (var parcelas = _connection.CreateCommand())
        {
            parcelas.Transaction = transaction;
            parcelas.CommandText = """
                DELETE FROM contas_pagar WHERE numNfe = @numNfe AND serie = @serie
                AND modelo = @modelo AND codForn = @codForn
                """;
            AdicionarChave(parcelas, numNfe, serie, modelo, codForn);
            await parcelas.ExecuteNonQueryAsync(cancellationToken);
        }

        int afetadas;
        await using (var compra = _connection.CreateCommand())
        {
            compra.Transaction = transaction;
            compra.CommandText = """
                DELETE FROM compras WHERE numNfe = @numNfe AND serie = @serie
                AND modelo = @modelo AND codForn = @codForn
                """;
            AdicionarChave(compra, numNfe, serie, modelo, codForn);
            afetadas = await compra.ExecuteNonQueryAsync(cancellationToken);
        }

        if (afetadas == 0)
        {
            await transaction.RollbackAsync(cancellationToken);
            return NotFound();
        }

        await transaction.CommitAsync(cancellationToken);
        return NoContent();
    }

    private const string SelectCompra = """
        SELECT c.*, f.fornecedor, t.transportador,
               COALESCE(v.placaMercosul, v.placaVeiculo) AS veiculo,
               fp.formaPagamento, cp.condPagamento,
               COALESCE((SELECT SUM(x.valorParcela) FROM contas_pagar x
                         WHERE x.numNfe = c.numNfe AND x.serie = c.serie
                           AND x.modelo = c.modelo AND x.codForn = c.codForn), 0) AS totalParcelas,
               COALESCE((SELECT SUM((i.quantidade * i.valorUnitario) + i.juros + i.taxas - i.desconto) FROM compras_itens i
                         WHERE i.numNfe = c.numNfe AND i.serie = c.serie
                           AND i.modelo = c.modelo AND i.codForn = c.codForn), 0) AS totalProdutos
        FROM compras c
        INNER JOIN fornecedores f ON f.codForn = c.codForn
        LEFT JOIN transportadores t ON t.codTransp = c.codTransp
        LEFT JOIN veiculos v ON v.codVeiculo = c.codVeic
        LEFT JOIN formas_pagamento fp ON fp.codFormaPagamento = c.codFormaPagamento
        LEFT JOIN condicoes_pagamento cp ON cp.codCondPagamento = c.codCondPagamento
        """;

    private static CompraReadDto MapearCompra(MySqlDataReader r) => new()
    {
        numNfe = r.GetInt32("numNfe"), serie = r.GetInt32("serie"), modelo = r.GetInt32("modelo"),
        codForn = r.GetInt32("codForn"), fornecedor = r.GetString("fornecedor"),
        pagina = Int32N(r, "pagina"), natOper = StringN(r, "natOper"), protAcesso = StringN(r, "protAcesso"),
        dataProtAcesso = DateN(r, "dataProtAcesso"), horaProtAcesso = TimeN(r, "horaProtAcesso"),
        chaveAcessoNFe = StringN(r, "chaveAcessoNFe"), dataEmitNfe = DateN(r, "dataEmitNfe"),
        dataEntNfe = DateN(r, "dataEntNfe"), horaEntNFe = TimeN(r, "horaEntNFe"),
        baseCalcIcms = DecimalN(r, "baseCalcIcms"), valorIcms = DecimalN(r, "valorIcms"),
        baseCalcIcmsSub = DecimalN(r, "baseCalcIcmsSub"), valorIcmsSub = DecimalN(r, "valorIcmsSub"),
        valorFreteNFe = DecimalN(r, "valorFreteNFe"), valorSeguroNFe = DecimalN(r, "valorSeguroNFe"),
        descontoNFe = DecimalN(r, "descontoNFe"), outrasDespNfe = DecimalN(r, "outrasDespNfe"),
        valorIpi = DecimalN(r, "valorIpi"), codTransp = Int32N(r, "codTransp"),
        transportador = StringN(r, "transportador"), fretePorContaNFe = Int32N(r, "fretePorContaNFe"),
        codVeic = Int32N(r, "codVeic"), veiculo = StringN(r, "veiculo"), qtdadeVol = Int32N(r, "qtdadeVol"),
        especieVol = StringN(r, "especieVol"), marcaVol = StringN(r, "marcaVol"), numVol = StringN(r, "numVol"),
        pesoBrutoVol = DecimalN(r, "pesoBrutoVol"), pesoLiqVol = DecimalN(r, "pesoLiqVol"),
        infComp = StringN(r, "infComp"), codFormaPagamento = Int32N(r, "codFormaPagamento"),
        formaPagamento = StringN(r, "formaPagamento"), codCondPagamento = Int32N(r, "codCondPagamento"),
        condPagamento = StringN(r, "condPagamento"), totalParcelas = r.GetDecimal("totalParcelas"),
        totalProdutos = r.GetDecimal("totalProdutos"),
        criado_em = r.GetDateTime("criado_em"), atualizado_em = r.GetDateTime("atualizado_em")
    };

    private static void AdicionarChave(MySqlCommand c, int nota, int serie, int modelo, int fornecedor)
    {
        c.Parameters.AddWithValue("@numNfe", nota); c.Parameters.AddWithValue("@serie", serie);
        c.Parameters.AddWithValue("@modelo", modelo); c.Parameters.AddWithValue("@codForn", fornecedor);
    }

    private static void AdicionarParametros(MySqlCommand c, CompraCreateDto d)
    {
        AdicionarChave(c, d.numNfe, d.serie, d.modelo, d.codForn);
        void Add(string nome, object? valor) => c.Parameters.AddWithValue(nome, valor ?? DBNull.Value);
        Add("@pagina", d.pagina); Add("@natOper", d.natOper); Add("@protAcesso", d.protAcesso);
        Add("@dataProtAcesso", d.dataProtAcesso); Add("@horaProtAcesso", d.horaProtAcesso);
        Add("@chaveAcessoNFe", d.chaveAcessoNFe); Add("@dataEmitNfe", d.dataEmitNfe);
        Add("@dataEntNfe", d.dataEntNfe); Add("@horaEntNFe", d.horaEntNFe);
        Add("@baseCalcIcms", d.baseCalcIcms); Add("@valorIcms", d.valorIcms);
        Add("@baseCalcIcmsSub", d.baseCalcIcmsSub); Add("@valorIcmsSub", d.valorIcmsSub);
        Add("@valorFreteNFe", d.valorFreteNFe); Add("@valorSeguroNFe", d.valorSeguroNFe);
        Add("@descontoNFe", d.descontoNFe); Add("@outrasDespNfe", d.outrasDespNfe);
        Add("@valorIpi", d.valorIpi); Add("@codTransp", d.codTransp);
        Add("@fretePorContaNFe", d.fretePorContaNFe); Add("@codVeic", d.codVeic);
        Add("@qtdadeVol", d.qtdadeVol); Add("@especieVol", d.especieVol); Add("@marcaVol", d.marcaVol);
        Add("@numVol", d.numVol); Add("@pesoBrutoVol", d.pesoBrutoVol); Add("@pesoLiqVol", d.pesoLiqVol);
        Add("@infComp", d.infComp); Add("@codFormaPagamento", d.codFormaPagamento);
        Add("@codCondPagamento", d.codCondPagamento);
    }

    private async Task GarantirTabelaItens(CancellationToken cancellationToken)
    {
        await using var command = _connection.CreateCommand();
        command.CommandText = """
            CREATE TABLE IF NOT EXISTS compras_itens (
                numNfe INT NOT NULL,
                serie INT NOT NULL,
                modelo INT NOT NULL,
                codForn INT NOT NULL,
                codProd INT NOT NULL,
                quantidade DECIMAL(12,3) NOT NULL,
                valorUnitario DECIMAL(12,2) NOT NULL,
                desconto DECIMAL(12,2) NOT NULL DEFAULT 0,
                juros DECIMAL(12,2) NOT NULL DEFAULT 0,
                taxas DECIMAL(12,2) NOT NULL DEFAULT 0,
                criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (numNfe, serie, modelo, codForn, codProd),
                KEY idx_compras_itens_produto (codProd)
            )
            """;
        await command.ExecuteNonQueryAsync(cancellationToken);

        await GarantirColunaItem("juros", cancellationToken);
        await GarantirColunaItem("taxas", cancellationToken);
    }

    private async Task GarantirColunaItem(string coluna, CancellationToken cancellationToken)
    {
        await using var verificar = _connection.CreateCommand();
        verificar.CommandText = """
            SELECT COUNT(*)
            FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'compras_itens' AND COLUMN_NAME = @coluna
            """;
        verificar.Parameters.AddWithValue("@coluna", coluna);
        if (Convert.ToInt32(await verificar.ExecuteScalarAsync(cancellationToken)) > 0) return;

        await using var alterar = _connection.CreateCommand();
        alterar.CommandText = coluna == "juros"
            ? "ALTER TABLE compras_itens ADD COLUMN juros DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER desconto"
            : "ALTER TABLE compras_itens ADD COLUMN taxas DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER juros";
        await alterar.ExecuteNonQueryAsync(cancellationToken);
    }

    private static string? StringN(MySqlDataReader r, string n) => r.IsDBNull(r.GetOrdinal(n)) ? null : r.GetString(n);
    private static int? Int32N(MySqlDataReader r, string n) => r.IsDBNull(r.GetOrdinal(n)) ? null : r.GetInt32(n);
    private static decimal? DecimalN(MySqlDataReader r, string n) => r.IsDBNull(r.GetOrdinal(n)) ? null : r.GetDecimal(n);
    private static DateOnly? DateN(MySqlDataReader r, string n) => r.IsDBNull(r.GetOrdinal(n)) ? null : DateOnly.FromDateTime(r.GetDateTime(n));
    private static TimeOnly? TimeN(MySqlDataReader r, string n) => r.IsDBNull(r.GetOrdinal(n)) ? null : TimeOnly.FromTimeSpan(r.GetTimeSpan(n));
}
