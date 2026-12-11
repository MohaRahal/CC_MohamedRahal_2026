import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Building2, CheckCircle2, CircleDollarSign, FileText, Loader2, Package, PencilLine, Plus, RotateCcw, Save, Search, Trash2, Truck, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AnimatedPage from '../AnimatedPage';
import { notify } from '../../components/feedback';
import { CondicaoPagamentoSelector, TransportadorSelector, VeiculoSelector } from '../../components/CompraDependencyModals';
import { comprasService } from '../../services/comprasService';
import { fornecedoresService } from '../../services/fornecedoresService';
import AddFornecedor from './AddFornecedor';
import AddProduto from './AddProduto';
import { transportadoresService } from '../../services/transportadoresService';
import { veiculosService } from '../../services/veiculosService';
import { produtosService } from '../../services/produtosService';
import { formasPagamentoService } from '../../services/formasPagamentoService';
import { condicoesPagamentosService } from '../../services/condicoesPagamentosService';

const hoje = () => {
  const agora = new Date();
  const offset = agora.getTimezoneOffset() * 60000;
  return new Date(agora.getTime() - offset).toISOString().slice(0, 10);
};

const inicial = {
  numNfe: '', serie: '1', modelo: '55', codForn: '', dataEmitNfe: hoje(),
  dataEntNfe: hoje(), codTransp: '', fretePorContaNFe: '', valorFreteNFe: '0', valorSeguroNFe: '0',
  codVeic: '', codCondPagamento: '',
};

const inteiros = new Set(['numNfe', 'serie', 'modelo', 'codForn', 'codTransp', 'fretePorContaNFe', 'codVeic', 'codCondPagamento']);
const decimais = new Set(['valorFreteNFe', 'valorSeguroNFe']);
const camposChaveNfe = new Set(['numNfe', 'serie', 'modelo']);
const moeda = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const rolarParaTopo = () => {
  const content = document.querySelector('main.erp-content-scroll');
  if (content) content.scrollTo({ top: 0, behavior: 'smooth' });
  else window.scrollTo({ top: 0, behavior: 'smooth' });
};

function Field({ label, required, children, className = '' }) {
  return <div className={`flex flex-col gap-2 ${className}`}><label>{label}{required && <span className="text-red-500"> *</span>}</label>{children}</div>;
}

function Section({ step, title, description, icon: Icon, children, className = '' }) {
  return (
    <section className={`overflow-hidden rounded-[30px] border border-sandstone/70 bg-white ${className}`}>
      <div className="flex items-start gap-4 bg-cream-paper/55 px-5 py-5 sm:px-7">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-ink-black"><Icon size={19} /></span>
        <div className="min-w-0 flex-1">
          {step && <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-gray">Etapa {step}</p>}
          <h3 className="text-base font-semibold text-ink-black">{title}</h3>
          {description && <p className="mt-1 text-sm leading-relaxed text-stone-gray">{description}</p>}
        </div>
      </div>
      <div className="p-5 sm:p-7">{children}</div>
    </section>
  );
}

export default function AddCompra() {
  const navigate = useNavigate();
  const [form, setForm] = useState(inicial);
  const [itens, setItens] = useState([]);
  const [fornecedores, setFornecedores] = useState([]);
  const [transportadores, setTransportadores] = useState([]);
  const [veiculos, setVeiculos] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [formas, setFormas] = useState([]);
  const [condicoes, setCondicoes] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [produtoModalOpen, setProdutoModalOpen] = useState(false);
  const [novoProdutoOpen, setNovoProdutoOpen] = useState(false);
  const [produtoSearch, setProdutoSearch] = useState('');
  const [fornecedorModalOpen, setFornecedorModalOpen] = useState(false);
  const [novoFornecedorOpen, setNovoFornecedorOpen] = useState(false);
  const [fornecedorSearch, setFornecedorSearch] = useState('');
  const [condicaoModalOpen, setCondicaoModalOpen] = useState(false);
  const [transportadorModalOpen, setTransportadorModalOpen] = useState(false);
  const [veiculoModalOpen, setVeiculoModalOpen] = useState(false);
  const [validacaoNfe, setValidacaoNfe] = useState({ status: 'idle', message: '' });
  const validacaoRequest = useRef(0);

  useEffect(() => {
    let active = true;
    const loadOptions = async () => {
      try {
        const token = localStorage.getItem('token');
        const [fornecedoresData, transportadoresData, veiculosData, produtosData, formasData, condicoesData] = await Promise.all([
          fornecedoresService.getFornecedores(),
          transportadoresService.getTransportadores(),
          veiculosService.getVeiculos(token),
          produtosService.getProdutos(),
          formasPagamentoService.getFormasPagamento(token),
          condicoesPagamentosService.getCondicoesPagamentos(token),
        ]);
        if (!active) return;
        setFornecedores(fornecedoresData || []);
        setTransportadores(transportadoresData || []);
        setVeiculos(veiculosData || []);
        setProdutos(produtosData || []);
        setFormas(formasData || []);
        setCondicoes(condicoesData || []);
      } catch (loadError) {
        console.error('Erro ao carregar opções da compra:', loadError);
        if (active) setError(loadError.message || 'Não foi possível carregar os cadastros auxiliares.');
      } finally {
        if (active) setLoadingOptions(false);
      }
    };
    loadOptions();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!produtoModalOpen && !novoProdutoOpen && !fornecedorModalOpen && !novoFornecedorOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape' || novoFornecedorOpen || novoProdutoOpen) return;
      setProdutoModalOpen(false);
      setNovoProdutoOpen(false);
      setFornecedorModalOpen(false);
      setNovoFornecedorOpen(false);
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [fornecedorModalOpen, novoFornecedorOpen, produtoModalOpen, novoProdutoOpen]);

  const veiculosFiltrados = useMemo(() => form.codTransp
    ? veiculos.filter((veiculo) => String(veiculo.codTransportador) === String(form.codTransp))
    : veiculos, [veiculos, form.codTransp]);

  const produtosFiltrados = useMemo(() => {
    const termo = produtoSearch.trim().toLocaleLowerCase('pt-BR');
    return produtos.filter((produto) => [produto.produto, produto.codigoBarras, produto.codProd]
      .some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(termo)));
  }, [produtoSearch, produtos]);

  const fornecedoresFiltrados = useMemo(() => {
    const termo = fornecedorSearch.trim().toLocaleLowerCase('pt-BR');
    return fornecedores.filter((fornecedor) => [
      fornecedor.fornecedor,
      fornecedor.apelido_NomeFantasia,
      fornecedor.cpf_cnpj,
      fornecedor.codForn,
    ].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(termo)));
  }, [fornecedorSearch, fornecedores]);

  const fornecedorSelecionado = fornecedores.find((item) => String(item.codForn) === String(form.codForn));
  const condicaoSelecionada = condicoes.find((item) => String(item.codCondPagamento) === String(form.codCondPagamento));
  const transportadorSelecionado = transportadores.find((item) => String(item.codTransp) === String(form.codTransp));
  const veiculoSelecionado = veiculosFiltrados.find((item) => String(item.codVeiculo) === String(form.codVeic));

  const subtotalProdutos = itens.reduce((total, item) =>
    total + (Number(item.quantidade || 0) * Number(item.valorUnitario || 0)), 0);
  const totalDescontos = itens.reduce((total, item) => total + Number(item.desconto || 0), 0);
  const totalProdutos = subtotalProdutos - totalDescontos;
  const totalCompra = totalProdutos + Number(form.valorFreteNFe || 0) + Number(form.valorSeguroNFe || 0);
  const quantidadeTotal = itens.reduce((total, item) => total + Number(item.quantidade || 0), 0);
  const numeroNfeValido = /^[1-9]\d{0,8}$/.test(form.numNfe);
  const chaveNfePreenchida = numeroNfeValido && Number(form.serie) > 0 && Number(form.modelo) > 0 && Number(form.codForn) > 0;
  const chaveNfeBloqueada = validacaoNfe.status === 'available';

  const change = (event) => {
    const { name } = event.target;
    const value = name === 'numNfe'
      ? event.target.value.replace(/\D/g, '').slice(0, 9)
      : event.target.value;
    if (camposChaveNfe.has(name)) {
      validacaoRequest.current += 1;
      setValidacaoNfe({ status: 'idle', message: '' });
    }
    setForm((current) => ({ ...current, [name]: value }));
  };

  const verificarChaveNfe = async (dados = form) => {
    if (!/^[1-9]\d{0,8}$/.test(dados.numNfe) || Number(dados.serie) <= 0 || Number(dados.modelo) <= 0 || Number(dados.codForn) <= 0 || chaveNfeBloqueada) return;

    const requestId = validacaoRequest.current + 1;
    validacaoRequest.current = requestId;
    const chave = {
      numNfe: Number(dados.numNfe),
      serie: Number(dados.serie),
      modelo: Number(dados.modelo),
      codForn: Number(dados.codForn),
    };

    setValidacaoNfe({ status: 'checking', message: 'Verificando a NF-e...' });
    try {
      const resultado = await comprasService.verificarChaveNfe(chave);
      if (requestId !== validacaoRequest.current) return;

      if (resultado?.existe) {
        setValidacaoNfe({
          status: 'duplicate',
          message: 'Já existe uma compra com esta NF-e, série, modelo fiscal e fornecedor.',
        });
        return;
      }

      setValidacaoNfe({
        status: 'available',
        message: 'NF-e e fornecedor disponíveis. Os quatro campos foram confirmados.',
      });
    } catch (validationError) {
      if (requestId !== validacaoRequest.current) return;
      setValidacaoNfe({
        status: 'error',
        message: validationError.message || 'Não foi possível verificar a NF-e.',
      });
    }
  };

  const editarChaveNfe = () => {
    validacaoRequest.current += 1;
    setValidacaoNfe({ status: 'idle', message: '' });
  };

  const selecionarFornecedor = (fornecedor) => {
    const dados = { ...form, codForn: String(fornecedor.codForn) };
    validacaoRequest.current += 1;
    setValidacaoNfe({ status: 'idle', message: '' });
    setForm((current) => ({
      ...current,
      codForn: String(fornecedor.codForn),
      codCondPagamento: fornecedor.codCondPagamento || current.codCondPagamento,
    }));
    setFornecedorModalOpen(false);
    setFornecedorSearch('');
    verificarChaveNfe(dados);
  };

  const fornecedorCriado = async (created) => {
    const updated = await fornecedoresService.getFornecedores();
    setFornecedores(updated || []);
    const novo = updated.find((item) => Number(item.codForn) === Number(created?.codForn));
    if (!novo) {
      notify('Fornecedor cadastrado. Selecione-o na lista para continuar.', 'info');
      setNovoFornecedorOpen(false);
      setFornecedorModalOpen(true);
      return;
    }
    selecionarFornecedor(novo);
    setNovoFornecedorOpen(false);
    notify('Fornecedor cadastrado e selecionado.', 'success');
  };

  const adicionarProduto = (produto) => {
    if (itens.some((item) => item.codProd === produto.codProd)) {
      notify('Este produto já foi adicionado à compra.', 'info');
      return;
    }
    setItens((current) => [...current, {
      codProd: produto.codProd,
      produto: produto.produto,
      codigoBarras: produto.codigoBarras,
      quantidade: '1',
      valorUnitario: produto.precoCompra ?? '',
      desconto: '0',
    }]);
    setProdutoModalOpen(false);
    setProdutoSearch('');
  };

  const produtoCriado = async (created) => {
    const updated = await produtosService.getProdutos();
    setProdutos(updated || []);
    const novo = updated.find((item) => Number(item.codProd) === Number(created?.codProd));
    setNovoProdutoOpen(false);
    if (!novo) {
      setProdutoModalOpen(true);
      notify('Produto cadastrado. Selecione-o na lista para continuar.', 'info');
      return;
    }
    adicionarProduto(novo);
    notify('Produto cadastrado e adicionado à compra.', 'success');
  };

  const alterarItem = (index, campo, valor) => setItens((current) =>
    current.map((item, position) => position === index ? { ...item, [campo]: valor } : item));
  const removerItem = (index) => setItens((current) => current.filter((_, position) => position !== index));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (validacaoNfe.status !== 'available') {
      setError(validacaoNfe.status === 'duplicate'
        ? validacaoNfe.message
        : 'Confirme o número da NF-e, a série, o modelo fiscal e o fornecedor antes de salvar a compra.');
      rolarParaTopo();
      return;
    }
    if (!form.codForn) {
      setError('Selecione o fornecedor da compra.');
      rolarParaTopo();
      return;
    }
    if (!form.dataEmitNfe || !form.dataEntNfe || form.dataEntNfe < form.dataEmitNfe || form.dataEntNfe > hoje()) {
      setError('A data de entrada deve ser maior ou igual à emissão e menor ou igual à data atual.');
      rolarParaTopo();
      return;
    }
    if (itens.length === 0) {
      setError('Adicione ao menos um produto à compra.');
      rolarParaTopo();
      return;
    }
    if ([form.valorFreteNFe, form.valorSeguroNFe].some((valor) => valor === '' || !Number.isFinite(Number(valor)) || Number(valor) < 0)) {
      setError('Frete e seguro devem ter valores iguais ou maiores que zero.');
      rolarParaTopo();
      return;
    }
    if (itens.some((item) => Number(item.quantidade) <= 0 || Number(item.valorUnitario) < 0 ||
      Number(item.desconto) < 0 || Number(item.desconto) > Number(item.quantidade) * Number(item.valorUnitario))) {
      setError('Preencha quantidade, valor e desconto válidos em todos os produtos.');
      rolarParaTopo();
      return;
    }

    const payload = {};
    Object.entries(form).forEach(([campo, valor]) => {
      if (valor === '') payload[campo] = null;
      else if (inteiros.has(campo)) payload[campo] = Number.parseInt(valor, 10);
      else if (decimais.has(campo)) payload[campo] = Number(valor);
      else payload[campo] = valor;
    });
    payload.parcelas = [];
    payload.itens = itens.map((item) => ({
      codProd: Number(item.codProd),
      quantidade: Number(item.quantidade),
      valorUnitario: Number(item.valorUnitario),
      desconto: Number(item.desconto || 0),
    }));

    try {
      setSaving(true);
      await comprasService.criar(payload);
      notify('Compra cadastrada com sucesso.', 'success');
      navigate('/compras');
    } catch (saveError) {
      console.error('Erro ao salvar compra:', saveError);
      setError(saveError.message || 'Não foi possível salvar a compra.');
      rolarParaTopo();
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm transition-all focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black disabled:cursor-wait disabled:opacity-60';

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-[#fafafa] px-5 pb-14 pt-24 font-sans text-gray-800 sm:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <Link to="/compras" className="mb-6 inline-flex items-center gap-2 text-sm text-stone-gray transition-colors hover:text-ink-black"><ArrowLeft size={16} /> Voltar para Compras</Link>

          <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div><h1 className="text-3xl font-light tracking-tight text-gray-900">Nova Compra</h1><p className="mt-1 text-sm text-stone-gray">Registre a nota fiscal de entrada e os produtos recebidos.</p></div>
            <div className="rounded-full bg-white px-4 py-2 text-sm text-stone-gray"><span className="font-medium text-ink-black">Total da compra:</span> {moeda(totalCompra)}</div>
          </div>

          {error && <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{error}</div>}

          <form onSubmit={submit} className="grid gap-6">
            <Section step="01" title="Identificação da nota" description="Informe os dados essenciais do documento e do fornecedor." icon={FileText}>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2 lg:col-span-3">
                  <div
                    className="grid gap-5 sm:grid-cols-3"
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget)) verificarChaveNfe();
                    }}
                  >
                    <Field label="Número da NF-e" required><input className={inputClass} type="text" inputMode="numeric" maxLength={9} name="numNfe" value={form.numNfe} onChange={change} disabled={chaveNfeBloqueada} placeholder="Até 9 dígitos" required /></Field>
                    <Field label="Série" required><input className={inputClass} type="number" min="1" name="serie" value={form.serie} onChange={change} disabled={chaveNfeBloqueada} required /></Field>
                    <Field label="Modelo fiscal" required><input className={inputClass} type="number" min="1" name="modelo" value={form.modelo} onChange={change} disabled={chaveNfeBloqueada} required /></Field>
                  </div>

                  <Field label="Fornecedor" required className="mt-4">
                    <button
                      type="button"
                      onClick={() => setFornecedorModalOpen(true)}
                      disabled={loadingOptions || chaveNfeBloqueada}
                      className={`${inputClass} flex min-h-[46px] items-center justify-between gap-3 text-left disabled:cursor-wait`}
                      aria-haspopup="dialog"
                    >
                      <span className={`min-w-0 truncate ${fornecedorSelecionado ? 'font-medium text-ink-black' : 'text-stone-gray'}`}>
                        {loadingOptions ? 'Carregando fornecedores...' : fornecedorSelecionado?.fornecedor || 'Selecionar fornecedor'}
                      </span>
                      <Search size={16} className="shrink-0 text-stone-gray" />
                    </button>
                    {fornecedorSelecionado && (
                      <p className="text-xs text-stone-gray">
                        Código #{fornecedorSelecionado.codForn}{fornecedorSelecionado.cpf_cnpj ? ` · ${fornecedorSelecionado.cpf_cnpj}` : ''}
                      </p>
                    )}
                  </Field>
                </div>
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="mb-2 block">Verificação da NF-e <span className="text-red-500">*</span></label>
                  <div className={`flex min-h-[46px] flex-col justify-center gap-3 rounded-2xl border px-3 py-3 ${
                    validacaoNfe.status === 'available' ? 'border-green-200 bg-green-50 text-green-800'
                      : validacaoNfe.status === 'duplicate' ? 'border-red-200 bg-red-50 text-red-700'
                        : validacaoNfe.status === 'error' ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-sandstone bg-cream-paper/40 text-stone-gray'
                  }`}>
                    {validacaoNfe.status !== 'idle' && (
                      <div className="flex min-w-0 items-start gap-2 text-xs leading-relaxed">
                        {validacaoNfe.status === 'checking' && <Loader2 size={16} className="mt-0.5 shrink-0 animate-spin" />}
                        {validacaoNfe.status === 'available' && <CheckCircle2 size={16} className="mt-0.5 shrink-0" />}
                        {(validacaoNfe.status === 'duplicate' || validacaoNfe.status === 'error') && <AlertTriangle size={16} className="mt-0.5 shrink-0" />}
                        <span>{validacaoNfe.message}</span>
                      </div>
                    )}

                    {validacaoNfe.status === 'available' ? (
                      <button type="button" onClick={editarChaveNfe} className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-green-300 bg-white px-4 py-2 text-xs font-semibold text-green-800 hover:bg-green-100">
                        <RotateCcw size={14} /> Alterar NF-e ou fornecedor
                      </button>
                    ) : (
                      <button type="button" onClick={() => verificarChaveNfe()} disabled={!chaveNfePreenchida || validacaoNfe.status === 'checking'} className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-sandstone bg-white px-4 py-2 text-xs font-semibold text-ink-black hover:border-fresh-grass disabled:cursor-not-allowed disabled:opacity-50">
                        {validacaoNfe.status === 'checking' ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                        Verificar NF-e
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </Section>

            <Section step="02" title="Datas da movimentação" description="Informe quando a nota foi emitida e quando a mercadoria entrou no estoque." icon={FileText}>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Data de emissão" required>
                  <input className={inputClass} type="date" name="dataEmitNfe" value={form.dataEmitNfe} max={hoje()} onChange={change} required />
                </Field>
                <Field label="Entrada da mercadoria" required>
                  <input className={inputClass} type="date" name="dataEntNfe" value={form.dataEntNfe} min={form.dataEmitNfe || undefined} max={hoje()} onChange={change} required />
                  <p className="text-xs text-stone-gray">Entre a emissão e a data atual.</p>
                </Field>
              </div>
            </Section>

            <Section step="03" title="Produtos da compra" description="Adicione os itens e edite quantidade, valor e desconto diretamente na tabela." icon={Package}>
              <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl bg-cream-paper/65 px-4 py-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-stone-gray">Produtos</p><p className="mt-1 text-lg font-semibold text-ink-black">{itens.length}</p></div>
                  <div className="rounded-2xl bg-cream-paper/65 px-4 py-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-stone-gray">Quantidade</p><p className="mt-1 text-lg font-semibold text-ink-black">{quantidadeTotal.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}</p></div>
                  <div className="rounded-2xl bg-cream-paper/65 px-4 py-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-stone-gray">Descontos</p><p className="mt-1 text-lg font-semibold text-ink-black">{moeda(totalDescontos)}</p></div>
                  <div className="rounded-2xl bg-fresh-grass/25 px-4 py-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-stone-gray">Total</p><p className="mt-1 text-lg font-semibold text-ink-black">{moeda(totalProdutos)}</p></div>
                </div>
                <button type="button" onClick={() => setProdutoModalOpen(true)} className="flex items-center justify-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white hover:bg-carbon"><Plus size={16} /> Adicionar Produto</button>
              </div>

              {itens.length === 0 ? (
                <div className="rounded-[22px] border border-dashed border-sandstone px-5 py-12 text-center"><Package size={28} className="mx-auto text-sandstone" /><p className="mt-3 text-sm font-medium text-gray-700">Nenhum produto adicionado</p><p className="mt-1 text-xs text-stone-gray">Clique em “Adicionar Produto” para montar a compra.</p></div>
              ) : (
                <div className="erp-content-scroll overflow-x-auto rounded-[22px] border border-sandstone/70">
                  <div className="flex items-center gap-2 border-b border-sandstone/70 bg-cream-paper/35 px-4 py-3 text-xs text-stone-gray">
                    <PencilLine size={14} /> Quantidade, valor e desconto podem ser alterados antes de salvar.
                  </div>
                  <table className="w-full min-w-[900px]">
                    <thead><tr><th className="px-4 py-3 text-left">Produto</th><th className="w-32 px-4 py-3 text-left">Quantidade</th><th className="w-40 px-4 py-3 text-left">Valor unitário</th><th className="w-36 px-4 py-3 text-left">Desconto</th><th className="w-36 px-4 py-3 text-right">Total do item</th><th className="w-16 px-4 py-3" /></tr></thead>
                    <tbody>
                      {itens.map((item, index) => {
                        const totalItem = (Number(item.quantidade || 0) * Number(item.valorUnitario || 0)) - Number(item.desconto || 0);
                        return (
                          <tr key={item.codProd} className="border-t border-gray-100 align-middle">
                            <td className="px-4 py-4"><p className="text-sm font-semibold text-gray-800">{item.produto}</p><p className="mt-1 text-xs text-gray-400">Código #{item.codProd}{item.codigoBarras ? ` · ${item.codigoBarras}` : ''}</p></td>
                            <td className="px-4 py-4"><input aria-label={`Quantidade de ${item.produto}`} className={`${inputClass} bg-white text-right font-medium`} type="number" min="0.01" step="0.01" value={item.quantidade} onChange={(event) => alterarItem(index, 'quantidade', event.target.value)} required /></td>
                            <td className="px-4 py-4"><div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-gray">R$</span><input aria-label={`Valor unitário de ${item.produto}`} className={`${inputClass} pl-10 text-right font-medium`} type="number" min="0" step="0.01" value={item.valorUnitario} onChange={(event) => alterarItem(index, 'valorUnitario', event.target.value)} required /></div></td>
                            <td className="px-4 py-4"><div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-gray">R$</span><input aria-label={`Desconto de ${item.produto}`} className={`${inputClass} pl-10 text-right`} type="number" min="0" step="0.01" value={item.desconto} onChange={(event) => alterarItem(index, 'desconto', event.target.value)} /></div></td>
                            <td className="px-4 py-4 text-right"><p className="text-sm font-semibold text-gray-800">{moeda(totalItem)}</p><p className="mt-1 text-[11px] text-stone-gray">Subtotal {moeda(Number(item.quantidade || 0) * Number(item.valorUnitario || 0))}</p></td>
                            <td className="px-4 py-3"><button type="button" onClick={() => removerItem(index)} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" title="Remover produto"><Trash2 size={16} /></button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-sandstone/70 bg-cream-paper/35">
                        <td colSpan="3" className="px-4 py-4 text-right text-xs font-semibold uppercase tracking-wider text-stone-gray">Resumo dos produtos</td>
                        <td className="px-4 py-4 text-right text-sm text-stone-gray">− {moeda(totalDescontos)}</td>
                        <td className="px-4 py-4 text-right text-base font-semibold text-ink-black">{moeda(totalProdutos)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </Section>

            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Section step="04" title="Pagamento" description="Selecione a condição de pagamento desta compra." icon={CircleDollarSign} className="h-full">
                <div>
                  <Field label="Condição de pagamento">
                    <button type="button" onClick={() => setCondicaoModalOpen(true)} disabled={loadingOptions} className={`${inputClass} flex items-center justify-between gap-3 text-left`}><span className={condicaoSelecionada ? 'font-medium text-ink-black' : 'text-stone-gray'}>{condicaoSelecionada?.condPagamento || 'Selecionar ou cadastrar'}</span><Plus size={16} /></button>
                  </Field>
                </div>
              </Section>

              <Section step="05" title="Transporte" description="Vincule transportador, veículo e responsabilidade pelo frete." icon={Truck} className="h-full">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Transportador"><button type="button" onClick={() => setTransportadorModalOpen(true)} disabled={loadingOptions} className={`${inputClass} flex items-center justify-between gap-3 text-left`}><span className={transportadorSelecionado ? 'font-medium text-ink-black' : 'text-stone-gray'}>{transportadorSelecionado?.transportador || 'Selecionar transportador'}</span><Search size={16} /></button></Field>
                  <Field label="Veículo"><button type="button" onClick={() => setVeiculoModalOpen(true)} disabled={loadingOptions || !transportadorSelecionado} className={`${inputClass} flex items-center justify-between gap-3 text-left`}><span className={veiculoSelecionado ? 'font-medium text-ink-black' : 'text-stone-gray'}>{veiculoSelecionado ? (veiculoSelecionado.placaMercosul || veiculoSelecionado.placaVeiculo || `Veículo #${veiculoSelecionado.codVeiculo}`) : form.codTransp ? 'Selecionar ou cadastrar veículo' : 'Selecione o transportador primeiro'}</span><Search size={16} /></button>{form.codTransp && <p className="text-xs text-stone-gray">Somente veículos deste transportador.</p>}</Field>
                  <Field label="Valor do frete"><input className={inputClass} type="number" name="valorFreteNFe" value={form.valorFreteNFe} onChange={change} min="0" step="0.01" required /></Field>
                  <Field label="Valor do seguro"><input className={inputClass} type="number" name="valorSeguroNFe" value={form.valorSeguroNFe} onChange={change} min="0" step="0.01" required /></Field>
                </div>
              </Section>
            </div>

            <div className="sticky bottom-4 z-20 flex flex-col-reverse justify-end gap-3 rounded-[24px] border border-sandstone/70 bg-white/95 p-4 backdrop-blur sm:flex-row">
              <Link to="/compras" className="rounded-xl border border-sandstone px-6 py-2.5 text-center text-sm font-medium text-gray-700 transition-colors hover:bg-cream-paper">Cancelar</Link>
              <button
                type="submit"
                disabled={saving || loadingOptions || validacaoNfe.status !== 'available'}
                title={validacaoNfe.status !== 'available' ? 'Verifique os dados da NF-e antes de salvar.' : 'Salvar compra'}
                className="flex items-center justify-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm font-medium text-white hover:bg-carbon disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                {saving ? 'Salvando...' : validacaoNfe.status === 'duplicate' ? 'NF-e já cadastrada' : 'Salvar Compra'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {condicaoModalOpen && (
        <CondicaoPagamentoSelector
          condicoes={condicoes}
          formas={formas}
          onClose={() => setCondicaoModalOpen(false)}
          onSelected={(condicao) => setForm((current) => ({ ...current, codCondPagamento: String(condicao.codCondPagamento) }))}
          onCreated={(updated, condicao) => {
            setCondicoes(updated || []);
            setForm((current) => ({ ...current, codCondPagamento: String(condicao.codCondPagamento) }));
          }}
        />
      )}

      {transportadorModalOpen && (
        <TransportadorSelector
          transportadores={transportadores}
          onClose={() => setTransportadorModalOpen(false)}
          onSelected={(transportador) => setForm((current) => ({ ...current, codTransp: transportador ? String(transportador.codTransp) : '', codVeic: '' }))}
          onCreated={(transportador) => {
            setTransportadores((current) => [...current.filter((item) => item.codTransp !== transportador.codTransp), transportador]);
            setForm((current) => ({ ...current, codTransp: String(transportador.codTransp), codVeic: '' }));
          }}
        />
      )}

      {veiculoModalOpen && transportadorSelecionado && (
        <VeiculoSelector
          veiculos={veiculosFiltrados}
          transportador={transportadorSelecionado}
          selectedId={form.codVeic}
          onClose={() => setVeiculoModalOpen(false)}
          onSelected={(veiculo) => setForm((current) => ({ ...current, codVeic: veiculo ? String(veiculo.codVeiculo) : '' }))}
          onCreated={(veiculo) => {
            setVeiculos((current) => [...current.filter((item) => String(item.codVeiculo) !== String(veiculo.codVeiculo)), veiculo]);
            setForm((current) => ({ ...current, codVeic: String(veiculo.codVeiculo) }));
          }}
        />
      )}

      {fornecedorModalOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setFornecedorModalOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="fornecedor-modal-title" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[32px] bg-white sm:max-h-[86vh] sm:rounded-[32px]">
            <header className="relative overflow-hidden bg-cream-paper px-6 py-6 sm:px-8">
              <div className="absolute -right-10 -top-14 h-40 w-40 rounded-full bg-fresh-grass/60" aria-hidden="true" />
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-fresh-grass"><Building2 size={21} /></span>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-gray">Fornecedores cadastrados</p>
                    <h2 id="fornecedor-modal-title" className="mt-1 text-2xl font-semibold text-ink-black">Selecionar Fornecedor</h2>
                    <p className="mt-1 text-sm text-stone-gray">Pesquise pelo nome, documento ou código.</p>
                  </div>
                </div>
                <button type="button" onClick={() => setFornecedorModalOpen(false)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-stone-gray hover:bg-ink-black hover:text-white" aria-label="Fechar"><X size={19} /></button>
              </div>
            </header>

            <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:px-8">
              <div className="relative flex-1">
                <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={fornecedorSearch}
                  onChange={(event) => setFornecedorSearch(event.target.value)}
                  placeholder="Buscar fornecedor..."
                  className={`${inputClass} pl-11`}
                  autoFocus
                />
              </div>
              <button type="button" onClick={() => { setFornecedorModalOpen(false); setNovoFornecedorOpen(true); }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white hover:bg-carbon"><Plus size={16} /> Novo fornecedor</button>
            </div>

            <div className="erp-content-scroll min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto p-4 sm:px-8">
              {fornecedoresFiltrados.length === 0 ? (
                <div className="py-14 text-center">
                  <Building2 size={28} className="mx-auto text-sandstone" />
                  <p className="mt-3 text-sm font-medium text-gray-700">Nenhum fornecedor encontrado</p>
                  <p className="mt-1 text-xs text-stone-gray">Tente pesquisar por outro nome ou documento.</p>
                </div>
              ) : fornecedoresFiltrados.map((fornecedor) => {
                const selecionado = String(form.codForn) === String(fornecedor.codForn);
                return (
                  <div key={fornecedor.codForn} className={`flex items-center justify-between gap-4 rounded-2xl px-4 py-4 transition-colors ${selecionado ? 'bg-fresh-grass/15' : 'hover:bg-gray-50'}`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900">{fornecedor.fornecedor}</p>
                      {fornecedor.apelido_NomeFantasia && <p className="mt-0.5 truncate text-xs text-stone-gray">{fornecedor.apelido_NomeFantasia}</p>}
                      <p className="mt-1 text-xs text-gray-400">Código #{fornecedor.codForn}{fornecedor.cpf_cnpj ? ` · ${fornecedor.cpf_cnpj}` : ''}</p>
                    </div>
                    <button type="button" onClick={() => selecionarFornecedor(fornecedor)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${selecionado ? 'bg-fresh-grass text-ink-black' : 'border border-gray-200 text-gray-700 hover:border-fresh-grass hover:bg-fresh-grass/15'}`}>
                      {selecionado ? 'Selecionado' : 'Selecionar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {novoFornecedorOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6">
          <section role="dialog" aria-modal="true" aria-labelledby="novo-fornecedor-title" className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[32px] bg-white sm:max-h-[92vh] sm:rounded-[32px]">
            <header className="flex shrink-0 items-center justify-between gap-4 bg-cream-paper px-6 py-5 sm:px-8">
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-gray">Cadastro durante a compra</p><h2 id="novo-fornecedor-title" className="mt-1 text-2xl font-semibold text-ink-black">Novo fornecedor</h2></div>
              <button type="button" onClick={() => { setNovoFornecedorOpen(false); setFornecedorModalOpen(true); }} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-stone-gray hover:text-ink-black" aria-label="Fechar"><X size={19} /></button>
            </header>
            <div className="erp-content-scroll min-h-0 flex-1 overflow-y-auto">
              <AddFornecedor embedded onCancel={() => { setNovoFornecedorOpen(false); setFornecedorModalOpen(true); }} onCreated={fornecedorCriado} />
            </div>
          </section>
        </div>
      )}

      {produtoModalOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setProdutoModalOpen(false); }}>
          <section role="dialog" aria-modal="true" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[32px] bg-white sm:max-h-[86vh] sm:rounded-[32px]">
            <header className="relative overflow-hidden bg-cream-paper px-6 py-6 sm:px-8">
              <div className="absolute -right-10 -top-14 h-40 w-40 rounded-full bg-fresh-grass/60" aria-hidden="true" />
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-4"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-fresh-grass"><Package size={21} /></span><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-gray">Produtos cadastrados</p><h2 className="mt-1 text-2xl font-semibold text-ink-black">Adicionar Produto</h2></div></div>
                <button type="button" onClick={() => setProdutoModalOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-stone-gray hover:bg-ink-black hover:text-white" aria-label="Fechar"><X size={19} /></button>
              </div>
            </header>
            <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:px-8">
              <div className="relative flex-1"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" /><input type="search" value={produtoSearch} onChange={(event) => setProdutoSearch(event.target.value)} placeholder="Buscar por produto, código ou código de barras..." className={`${inputClass} pl-11`} autoFocus /></div>
              <button type="button" onClick={() => { setProdutoModalOpen(false); setNovoProdutoOpen(true); }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white hover:bg-carbon"><Plus size={16} /> Novo produto</button>
            </div>
            <div className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto p-4 sm:px-8">
              {produtosFiltrados.length === 0 ? <p className="py-12 text-center text-sm text-gray-500">Nenhum produto encontrado.</p> : produtosFiltrados.map((produto) => {
                const added = itens.some((item) => item.codProd === produto.codProd);
                return (
                  <div key={produto.codProd} className="flex items-center justify-between gap-4 rounded-xl px-3 py-4 hover:bg-gray-50">
                    <div className="min-w-0"><p className="truncate text-sm font-medium text-gray-900">{produto.produto}</p><p className="mt-1 text-xs text-gray-400">#{produto.codProd}{produto.codigoBarras ? ` · ${produto.codigoBarras}` : ''} · Compra: {moeda(produto.precoCompra)}</p></div>
                    <button type="button" onClick={() => adicionarProduto(produto)} disabled={added} className="shrink-0 rounded-full border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:border-fresh-grass hover:bg-fresh-grass/15 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400">{added ? 'Adicionado' : 'Adicionar'}</button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {novoProdutoOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6">
          <section role="dialog" aria-modal="true" aria-labelledby="novo-produto-title" className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[32px] bg-white sm:max-h-[92vh] sm:rounded-[32px]">
            <header className="flex shrink-0 items-center justify-between gap-4 bg-cream-paper px-6 py-5 sm:px-8">
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-gray">Cadastro durante a compra</p><h2 id="novo-produto-title" className="mt-1 text-2xl font-semibold text-ink-black">Novo produto</h2></div>
              <button type="button" onClick={() => { setNovoProdutoOpen(false); setProdutoModalOpen(true); }} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-stone-gray hover:text-ink-black" aria-label="Fechar"><X size={19} /></button>
            </header>
            <div className="erp-content-scroll min-h-0 flex-1 overflow-y-auto">
              <AddProduto embedded onCancel={() => { setNovoProdutoOpen(false); setProdutoModalOpen(true); }} onCreated={produtoCriado} />
            </div>
          </section>
        </div>
      )}
    </AnimatedPage>
  );
}
