using Api.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using System.Security.Claims;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VeiculosController : ControllerBase
{
    private const string SelectVeiculo = """
        SELECT
            v.codVeiculo,
            v.placaVeiculo,
            v.placaMercosul,
            v.chassi,
            v.codModelo,
            v.codTransportador,
            v.codANTT,
            v.criado_em,
            v.atualizado_em,
            mo.modelo AS Modelo_nome,
            t.transportador AS Transportador_nome,
            t.apelido_NomeFantasia AS Transportador_fantasia
        FROM veiculos v
        LEFT JOIN modelos mo ON mo.codModelo = v.codModelo
        LEFT JOIN transportadores t ON t.codTransp = v.codTransportador
        """;

    private readonly MySqlConnection _connection;

    public VeiculosController(MySqlConnection connection)
    {
        _connection = connection;
    }

    [HttpGet]
    public async Task<ActionResult<List<VeiculosReadDto>>> Listar(CancellationToken cancellationToken)
    {
        var veiculos = new List<VeiculosReadDto>();
        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = SelectVeiculo + " ORDER BY COALESCE(v.placaMercosul, v.placaVeiculo), v.codVeiculo";
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) veiculos.Add(MapearVeiculo(reader));
        return Ok(veiculos);
    }

    [HttpGet("transportador/{codTransportador:int}")]
    public async Task<ActionResult<List<VeiculosReadDto>>> ListarPorTransportador(int codTransportador, CancellationToken cancellationToken)
    {
        var veiculos = new List<VeiculosReadDto>();
        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = SelectVeiculo + " WHERE v.codTransportador = @codTransportador ORDER BY COALESCE(v.placaMercosul, v.placaVeiculo), v.codVeiculo";
        command.Parameters.AddWithValue("@codTransportador", codTransportador);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken)) veiculos.Add(MapearVeiculo(reader));
        return Ok(veiculos);
    }

    [HttpGet("{codVeiculo:int}")]
    public async Task<ActionResult<VeiculosReadDto>> BuscarPorCodigo(int codVeiculo, CancellationToken cancellationToken)
    {
        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = SelectVeiculo + " WHERE v.codVeiculo = @codVeiculo";
        command.Parameters.AddWithValue("@codVeiculo", codVeiculo);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        return await reader.ReadAsync(cancellationToken)
            ? Ok(MapearVeiculo(reader))
            : NotFound("Veículo não encontrado.");
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult> Criar([FromBody] VeiculosCreateDto veiculoDto, CancellationToken cancellationToken)
    {
        var validation = Validar(veiculoDto.placaVeiculo, veiculoDto.placaMercosul, veiculoDto.codModelo, veiculoDto.codTransportador);
        if (validation is not null) return BadRequest(validation);

        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim, out var idUserLogado) || idUserLogado <= 0)
        {
            return Unauthorized("Sessão inválida ou expirada. Entre novamente para cadastrar o veículo.");
        }

        await _connection.OpenAsync(cancellationToken);

        await using (var usuarioCommand = _connection.CreateCommand())
        {
            usuarioCommand.CommandText = "SELECT 1 FROM usuarios WHERE codUsuario = @codUsuario AND ativo = 1 LIMIT 1";
            usuarioCommand.Parameters.AddWithValue("@codUsuario", idUserLogado);
            if (await usuarioCommand.ExecuteScalarAsync(cancellationToken) is null)
            {
                return Unauthorized("O usuário desta sessão não existe ou está inativo. Entre novamente.");
            }
        }

        await using var command = _connection.CreateCommand();
        command.CommandText = """
            INSERT INTO veiculos (placaVeiculo, placaMercosul, chassi, codModelo, codTransportador, codANTT, codUsuario)
            VALUES (@placaVeiculo, @placaMercosul, @chassi, @codModelo, @codTransportador, @codANTT, @codUsuario)
            """;
        AdicionarTexto(command, "@placaVeiculo", veiculoDto.placaVeiculo);
        AdicionarTexto(command, "@placaMercosul", veiculoDto.placaMercosul);
        AdicionarTexto(command, "@chassi", veiculoDto.chassi);
        command.Parameters.AddWithValue("@codModelo", veiculoDto.codModelo);
        command.Parameters.AddWithValue("@codTransportador", veiculoDto.codTransportador);
        AdicionarTexto(command, "@codANTT", veiculoDto.codANTT);
        command.Parameters.AddWithValue("@codUsuario", idUserLogado);

        if (await command.ExecuteNonQueryAsync(cancellationToken) <= 0)
            return StatusCode(500, "Não foi possível criar o veículo.");

        var codVeiculo = checked((int)command.LastInsertedId);
        return CreatedAtAction(nameof(BuscarPorCodigo), new { codVeiculo }, new { codVeiculo });
    }

    [HttpPatch("{codVeiculo:int}")]
    public async Task<ActionResult> Atualizar(int codVeiculo, [FromBody] VeiculosUpdateDto veiculoDto, CancellationToken cancellationToken)
    {
        var validation = Validar(veiculoDto.placaVeiculo, veiculoDto.placaMercosul, veiculoDto.codModelo, veiculoDto.codTransportador);
        if (validation is not null) return BadRequest(validation);

        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = """
            UPDATE veiculos SET
                placaVeiculo = @placaVeiculo,
                placaMercosul = @placaMercosul,
                chassi = @chassi,
                codModelo = @codModelo,
                codTransportador = @codTransportador,
                codANTT = @codANTT
            WHERE codVeiculo = @codVeiculo
            """;
        command.Parameters.AddWithValue("@codVeiculo", codVeiculo);
        AdicionarTexto(command, "@placaVeiculo", veiculoDto.placaVeiculo);
        AdicionarTexto(command, "@placaMercosul", veiculoDto.placaMercosul);
        AdicionarTexto(command, "@chassi", veiculoDto.chassi);
        command.Parameters.AddWithValue("@codModelo", veiculoDto.codModelo!.Value);
        command.Parameters.AddWithValue("@codTransportador", veiculoDto.codTransportador!.Value);
        AdicionarTexto(command, "@codANTT", veiculoDto.codANTT);

        return await command.ExecuteNonQueryAsync(cancellationToken) > 0
            ? NoContent()
            : NotFound("Veículo não encontrado.");
    }

    [HttpDelete("{codVeiculo:int}")]
    public async Task<ActionResult> Deletar(int codVeiculo, CancellationToken cancellationToken)
    {
        await _connection.OpenAsync(cancellationToken);
        try
        {
            await using var command = _connection.CreateCommand();
            command.CommandText = "DELETE FROM veiculos WHERE codVeiculo = @codVeiculo";
            command.Parameters.AddWithValue("@codVeiculo", codVeiculo);
            return await command.ExecuteNonQueryAsync(cancellationToken) > 0
                ? NoContent()
                : NotFound("Veículo não encontrado.");
        }
        catch (MySqlException ex) when (
            ex.Number == 1451 || ex.SqlState == "23000" ||
            ex.Message.Contains("foreign key constraint", StringComparison.OrdinalIgnoreCase))
        {
            return Conflict("Este veículo está sendo usado por outro cadastro e não pode ser excluído.");
        }
    }

    private static string? Validar(string? placaVeiculo, string? placaMercosul, int? codModelo, int? codTransportador)
    {
        if (string.IsNullOrWhiteSpace(placaVeiculo) && string.IsNullOrWhiteSpace(placaMercosul))
            return "Informe a placa antiga ou a placa Mercosul.";
        if (codModelo is null or <= 0) return "Selecione um modelo válido.";
        if (codTransportador is null or <= 0) return "Selecione um transportador válido.";
        return null;
    }

    private static void AdicionarTexto(MySqlCommand command, string nome, string? valor)
    {
        command.Parameters.AddWithValue(nome, string.IsNullOrWhiteSpace(valor) ? DBNull.Value : valor.Trim().ToUpperInvariant());
    }

    private static VeiculosReadDto MapearVeiculo(MySqlDataReader reader)
    {
        var veiculo = new VeiculosReadDto
        {
            codVeiculo = reader.GetInt32("codVeiculo"),
            placaVeiculo = LerTexto(reader, "placaVeiculo"),
            placaMercosul = LerTexto(reader, "placaMercosul"),
            chassi = LerTexto(reader, "chassi"),
            codModelo = reader.GetInt32("codModelo"),
            codTransportador = reader.GetInt32("codTransportador"),
            codANTT = LerTexto(reader, "codANTT"),
            criado_em = reader.GetDateTime("criado_em"),
            atualizado_em = reader.GetDateTime("atualizado_em")
        };

        veiculo.Modelo = new VeiculoModeloReadDto
        {
            codModelo = veiculo.codModelo,
            modelo = LerTexto(reader, "Modelo_nome")
        };
        veiculo.Transportador = new VeiculoTransportadorReadDto
        {
            codTransp = veiculo.codTransportador,
            transportador = LerTexto(reader, "Transportador_nome"),
            apelido_NomeFantasia = LerTexto(reader, "Transportador_fantasia")
        };
        return veiculo;
    }

    private static string? LerTexto(MySqlDataReader reader, string coluna)
    {
        var ordinal = reader.GetOrdinal(coluna);
        return reader.IsDBNull(ordinal) ? null : reader.GetString(ordinal);
    }
}
