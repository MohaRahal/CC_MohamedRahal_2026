namespace Api.DTOs;

public class ContaPagarDto
{
    public int numParcela { get; set; }
    public DateOnly vencimentoParcela { get; set; }
    public decimal valorParcela { get; set; }
    public int codFormaPagamento { get; set; }
    public string? formaPagamento { get; set; }
}

public class CompraItemReadDto
{
    public int codProd { get; set; }
    public string? produto { get; set; }
    public decimal quantidade { get; set; }
    public decimal valorUnitario { get; set; }
    public decimal desconto { get; set; }
    public decimal juros { get; set; }
    public decimal taxas { get; set; }
    public decimal total { get; set; }
}

public class CompraItemCreateDto
{
    public int codProd { get; set; }
    public decimal quantidade { get; set; }
    public decimal valorUnitario { get; set; }
    public decimal desconto { get; set; }
    public decimal juros { get; set; }
    public decimal taxas { get; set; }
}

public class CompraReadDto
{
    public int numNfe { get; set; }
    public int serie { get; set; }
    public int modelo { get; set; }
    public int codForn { get; set; }
    public string? fornecedor { get; set; }
    public int? pagina { get; set; }
    public string? natOper { get; set; }
    public string? protAcesso { get; set; }
    public DateOnly? dataProtAcesso { get; set; }
    public TimeOnly? horaProtAcesso { get; set; }
    public string? chaveAcessoNFe { get; set; }
    public DateOnly? dataEmitNfe { get; set; }
    public DateOnly? dataEntNfe { get; set; }
    public TimeOnly? horaEntNFe { get; set; }
    public decimal? baseCalcIcms { get; set; }
    public decimal? valorIcms { get; set; }
    public decimal? baseCalcIcmsSub { get; set; }
    public decimal? valorIcmsSub { get; set; }
    public decimal? valorFreteNFe { get; set; }
    public decimal? valorSeguroNFe { get; set; }
    public decimal? descontoNFe { get; set; }
    public decimal? outrasDespNfe { get; set; }
    public decimal? valorIpi { get; set; }
    public int? codTransp { get; set; }
    public string? transportador { get; set; }
    public int? fretePorContaNFe { get; set; }
    public int? codVeic { get; set; }
    public string? veiculo { get; set; }
    public int? qtdadeVol { get; set; }
    public string? especieVol { get; set; }
    public string? marcaVol { get; set; }
    public string? numVol { get; set; }
    public decimal? pesoBrutoVol { get; set; }
    public decimal? pesoLiqVol { get; set; }
    public string? infComp { get; set; }
    public int? codFormaPagamento { get; set; }
    public string? formaPagamento { get; set; }
    public int? codCondPagamento { get; set; }
    public string? condPagamento { get; set; }
    public decimal totalParcelas { get; set; }
    public decimal totalProdutos { get; set; }
    public DateTime criado_em { get; set; }
    public DateTime atualizado_em { get; set; }
    public List<ContaPagarDto> parcelas { get; set; } = new();
    public List<CompraItemReadDto> itens { get; set; } = new();
}

public class CompraCreateDto
{
    public int numNfe { get; set; }
    public int serie { get; set; }
    public int modelo { get; set; }
    public int codForn { get; set; }
    public int? pagina { get; set; }
    public string? natOper { get; set; }
    public string? protAcesso { get; set; }
    public DateOnly? dataProtAcesso { get; set; }
    public TimeOnly? horaProtAcesso { get; set; }
    public string? chaveAcessoNFe { get; set; }
    public DateOnly? dataEmitNfe { get; set; }
    public DateOnly? dataEntNfe { get; set; }
    public TimeOnly? horaEntNFe { get; set; }
    public decimal? baseCalcIcms { get; set; }
    public decimal? valorIcms { get; set; }
    public decimal? baseCalcIcmsSub { get; set; }
    public decimal? valorIcmsSub { get; set; }
    public decimal? valorFreteNFe { get; set; }
    public decimal? valorSeguroNFe { get; set; }
    public decimal? descontoNFe { get; set; }
    public decimal? outrasDespNfe { get; set; }
    public decimal? valorIpi { get; set; }
    public int? codTransp { get; set; }
    public int? fretePorContaNFe { get; set; }
    public int? codVeic { get; set; }
    public int? qtdadeVol { get; set; }
    public string? especieVol { get; set; }
    public string? marcaVol { get; set; }
    public string? numVol { get; set; }
    public decimal? pesoBrutoVol { get; set; }
    public decimal? pesoLiqVol { get; set; }
    public string? infComp { get; set; }
    public int? codFormaPagamento { get; set; }
    public int? codCondPagamento { get; set; }
    public List<ContaPagarDto> parcelas { get; set; } = new();
    public List<CompraItemCreateDto> itens { get; set; } = new();
}
