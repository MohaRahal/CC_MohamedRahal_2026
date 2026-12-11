using MySqlConnector;

namespace Api;

public static class EstoqueSchema
{
    public static async Task GarantirMovimentacoes(MySqlConnection connection, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = """
            CREATE TABLE IF NOT EXISTS movimentacoes (
              codMov INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
              codProd INT NOT NULL,
              codUsuario INT NOT NULL,
              tipo VARCHAR(10) NOT NULL,
              quantidade DECIMAL(12,3) NOT NULL,
              saldoAnterior DECIMAL(12,3) NOT NULL,
              saldoAtual DECIMAL(12,3) NOT NULL,
              motivo VARCHAR(255) NULL,
              numNfe INT NULL,
              serie INT NULL,
              modelo INT NULL,
              criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              KEY idx_mov_produto (codProd),
              FOREIGN KEY (codProd) REFERENCES produtos(codProd),
              FOREIGN KEY (codUsuario) REFERENCES usuarios(codUsuario)
            )
            """;
        await command.ExecuteNonQueryAsync(cancellationToken);
    }
}
