using Api.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using System.Security.Claims;

namespace Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MarcasController : ControllerBase
{
    private readonly MySqlConnection _connection;
    public MarcasController(MySqlConnection connection)
    {
        _connection = connection;
    }

    [HttpGet]
    public async Task<ActionResult<List<MarcaReadDto>>> Listar(CancellationToken cancellationToken)
    {
        var marcas = new List<MarcaReadDto>();
        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = "SELECT codMarca, marca, criado_em, atualizado_em FROM marcas";
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            marcas.Add(new MarcaReadDto
            {
                codMarca = reader.GetInt32("codMarca"),
                marca = reader.GetString("marca"),
                criado_em = reader.GetDateTime("criado_em"),
                atualizado_em = reader.GetDateTime("atualizado_em")
            });
        }
        return Ok(marcas);
    }
    [HttpGet("{codMarca}")]
    public async Task<ActionResult<MarcaReadDto>> Obter(int codMarca, CancellationToken cancellationToken)
    {
        await _connection.OpenAsync(cancellationToken);
        await using var command = _connection.CreateCommand();
        command.CommandText = "SELECT codMarca, marca, criado_em, atualizado_em FROM marcas WHERE codMarca = @codMarca";
        command.Parameters.AddWithValue("@codMarca", codMarca);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (await reader.ReadAsync(cancellationToken))
        {
            return Ok(new MarcaReadDto
            {
                codMarca = reader.GetInt32("codMarca"),
                marca = reader.GetString("marca"),
                criado_em = reader.GetDateTime("criado_em"),
                atualizado_em = reader.GetDateTime("atualizado_em")
            });
        }
        return NotFound();
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult> Criar([FromBody] MarcaCreateDto marcaDto, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(marcaDto.marca)) return BadRequest("O nome da marca é obrigatório.");
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim, out var idUserLogado) || idUserLogado <= 0)
        {
            return Unauthorized("Sessão inválida ou expirada. Entre novamente para cadastrar a marca.");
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
        command.CommandText = "INSERT INTO marcas (marca, codUsuario) VALUES (@marca, @codUsuario)";
        command.Parameters.AddWithValue("@marca", marcaDto.marca.Trim());
        command.Parameters.AddWithValue("@codUsuario", idUserLogado);

        var rowsAffected = await command.ExecuteNonQueryAsync(cancellationToken);
        if (rowsAffected > 0)
        {
            return Ok(new { codMarca = command.LastInsertedId, marca = marcaDto.marca });
        }
        return StatusCode(500, "Erro ao criar marca.");
    }
    [HttpDelete("{codMarca}")]
    public async Task<ActionResult> Excluir(int codMarca, CancellationToken cancellationToken)
    {
        await _connection.OpenAsync(cancellationToken);
        try
        {
            await using (var vinculos = _connection.CreateCommand())
            {
                vinculos.CommandText = """
                    SELECT
                        (SELECT COUNT(*) FROM modelos WHERE codMarca = @codMarca) +
                        (SELECT COUNT(*) FROM produtos WHERE codMarca = @codMarca)
                    """;
                vinculos.Parameters.AddWithValue("@codMarca", codMarca);
                var totalVinculos = Convert.ToInt64(await vinculos.ExecuteScalarAsync(cancellationToken));
                if (totalVinculos > 0)
                {
                    return Conflict("Esta marca está sendo usada em modelos ou produtos e não pode ser excluída.");
                }
            }

            await using var command = _connection.CreateCommand();
            command.CommandText = "DELETE FROM marcas WHERE codMarca = @codMarca";
            command.Parameters.AddWithValue("@codMarca", codMarca);
            return await command.ExecuteNonQueryAsync(cancellationToken) > 0
                ? NoContent()
                : NotFound("Marca não encontrada.");
        }
        catch (MySqlException ex) when (
            ex.Number == 1451 || ex.SqlState == "23000" ||
            ex.Message.Contains("foreign key constraint", StringComparison.OrdinalIgnoreCase))
        {
            return Conflict("Esta marca está sendo usada por outro cadastro e não pode ser excluída.");
        }
    }
    [HttpPatch("{codMarca}")]
    public async Task<ActionResult> Atualizar(int codMarca, [FromBody] MarcaUpdateDto marcaDto, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(marcaDto.marca)) return BadRequest("O nome da marca é obrigatório.");
        await _connection.OpenAsync(cancellationToken);
        try
        {
            await using var command = _connection.CreateCommand();
            command.CommandText = "UPDATE marcas SET marca = @marca WHERE codMarca = @codMarca";
            command.Parameters.AddWithValue("@marca", marcaDto.marca.Trim());
            command.Parameters.AddWithValue("@codMarca", codMarca);
            var rowsAffected = await command.ExecuteNonQueryAsync(cancellationToken);
            if (rowsAffected > 0)
            {
                return NoContent();
            }
            return NotFound("Marca não encontrada.");
        }
        finally
        {
            await _connection.CloseAsync();
        }
    }
}
