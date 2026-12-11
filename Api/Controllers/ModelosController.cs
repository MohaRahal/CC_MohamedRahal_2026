using Api.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using System.Security.Claims;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ModelosController : ControllerBase
{
    private readonly MySqlConnection _connection;
    public ModelosController(MySqlConnection connection)
    {
        _connection = connection;
    }

    [HttpGet]
    public async Task<ActionResult<List<ModeloReadDto>>> Listar(CancellationToken cancellationToken)
    {
        var modelos = new List<ModeloReadDto>();
        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = "SELECT codModelo, modelo, codMarca, criado_em, atualizado_em FROM modelos ORDER BY modelo";
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            modelos.Add(new ModeloReadDto
            {
                codModelo = reader.GetInt32("codModelo"),
                modelo = reader.GetString("modelo"),
                codMarca = reader.GetInt32("codMarca"),
                criado_em = reader.GetDateTime("criado_em"),
                atualizado_em = reader.GetDateTime("atualizado_em")
            });
        }
        return Ok(modelos);
    }

    [HttpGet("{codModelo:int}")]
    public async Task<ActionResult<ModeloReadDto>> Obter(int codModelo, CancellationToken cancellationToken)
    {
        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = "SELECT codModelo, modelo, codMarca, criado_em, atualizado_em FROM modelos WHERE codModelo = @codModelo";
        command.Parameters.AddWithValue("@codModelo", codModelo);

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken)) return NotFound("Modelo não encontrado.");

        return Ok(new ModeloReadDto
        {
            codModelo = reader.GetInt32("codModelo"),
            modelo = reader.GetString("modelo"),
            codMarca = reader.GetInt32("codMarca"),
            criado_em = reader.GetDateTime("criado_em"),
            atualizado_em = reader.GetDateTime("atualizado_em")
        });
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult> Criar([FromBody] ModeloCreateDto modeloDto, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(modeloDto.modelo)) return BadRequest("O nome do modelo é obrigatório.");
        if (modeloDto.codMarca <= 0) return BadRequest("Selecione uma marca válida.");
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim, out var idUserLogado) || idUserLogado <= 0)
        {
            return Unauthorized("Sessão inválida ou expirada. Entre novamente para cadastrar o modelo.");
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
        command.CommandText = "INSERT INTO modelos (modelo, codMarca, codUsuario) VALUES (@modelo, @codMarca, @codUsuario)";
        command.Parameters.AddWithValue("@modelo", modeloDto.modelo.Trim());
        command.Parameters.AddWithValue("@codMarca", modeloDto.codMarca);
        command.Parameters.AddWithValue("@codUsuario", idUserLogado);

        var rowsAffected = await command.ExecuteNonQueryAsync(cancellationToken);
        if (rowsAffected > 0)
        {
            var codModelo = checked((int)command.LastInsertedId);
            return CreatedAtAction(nameof(Obter), new { codModelo }, new { codModelo, modelo = modeloDto.modelo.Trim(), codMarca = modeloDto.codMarca });
        }
        return StatusCode(500, "Erro ao criar modelo.");
    }

    [HttpPatch("{codModelo:int}")]
    public async Task<ActionResult> Atualizar(int codModelo, [FromBody] ModeloUpdateDto modeloDto, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(modeloDto.modelo)) return BadRequest("O nome do modelo é obrigatório.");
        if (!modeloDto.codMarca.HasValue || modeloDto.codMarca <= 0) return BadRequest("Selecione uma marca válida.");

        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = "UPDATE modelos SET modelo = @modelo, codMarca = @codMarca WHERE codModelo = @codModelo";
        command.Parameters.AddWithValue("@modelo", modeloDto.modelo.Trim());
        command.Parameters.AddWithValue("@codMarca", modeloDto.codMarca.Value);
        command.Parameters.AddWithValue("@codModelo", codModelo);

        return await command.ExecuteNonQueryAsync(cancellationToken) > 0
            ? NoContent()
            : NotFound("Modelo não encontrado.");
    }

    [HttpDelete("{codModelo:int}")]
    public async Task<ActionResult> Excluir(int codModelo, CancellationToken cancellationToken)
    {
        await _connection.OpenAsync(cancellationToken);
        try
        {
            await using (var vinculos = _connection.CreateCommand())
            {
                vinculos.CommandText = "SELECT COUNT(*) FROM veiculos WHERE codModelo = @codModelo";
                vinculos.Parameters.AddWithValue("@codModelo", codModelo);
                var totalVinculos = Convert.ToInt64(await vinculos.ExecuteScalarAsync(cancellationToken));
                if (totalVinculos > 0)
                {
                    return Conflict("Este modelo está sendo usado em veículos e não pode ser excluído.");
                }
            }

            await using var command = _connection.CreateCommand();
            command.CommandText = "DELETE FROM modelos WHERE codModelo = @codModelo";
            command.Parameters.AddWithValue("@codModelo", codModelo);
            return await command.ExecuteNonQueryAsync(cancellationToken) > 0
                ? NoContent()
                : NotFound("Modelo não encontrado.");
        }
        catch (MySqlException ex) when (
            ex.Number == 1451 || ex.SqlState == "23000" ||
            ex.Message.Contains("foreign key constraint", StringComparison.OrdinalIgnoreCase))
        {
            return Conflict("Este modelo está sendo usado por outro cadastro e não pode ser excluído.");
        }
    }
}
