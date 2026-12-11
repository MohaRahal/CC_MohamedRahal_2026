import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, CircleDollarSign, Loader2, Package, Plus, Save, Search, Trash2, X } from 'lucide-react';
import AnimatedPage from '../AnimatedPage';
import AddCliente from './AddCliente';
import AddProduto from './AddProduto';
import { FormaPagamentoSelector } from '../../components/CompraDependencyModals';
import { clientesService } from '../../services/clientesService';
import { formasPagamentoService } from '../../services/formasPagamentoService';
import { produtosService } from '../../services/produtosService';
import { vendasService } from '../../services/vendasService';

const moeda = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const inputClass = 'w-full rounded-xl border border-sandstone bg-white px-4 py-3 text-sm outline-none focus:border-ink-black';

function SelectorModal({ title, subtitle, icon: Icon, search, onSearch, onClose, onCreate, createLabel, children }) {
  return <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[32px] bg-white sm:max-h-[86vh] sm:rounded-[32px]">
      <header className="relative flex items-start justify-between gap-4 overflow-hidden bg-cream-paper px-6 py-6 sm:px-8">
        <div className="flex items-center gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-fresh-grass"><Icon size={21} /></span><div><h2 className="text-xl font-semibold text-ink-black">{title}</h2><p className="mt-1 text-sm text-stone-gray">{subtitle}</p></div></div>
        <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full bg-white p-2.5 text-stone-gray hover:text-ink-black"><X size={19} /></button>
      </header>
      <div className="flex flex-col gap-3 border-b border-sandstone/60 p-5 sm:flex-row sm:px-8"><div className="relative flex-1"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-gray" /><input autoFocus type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Pesquisar..." className={`${inputClass} pl-11`} /></div><button type="button" onClick={onCreate} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white"><Plus size={16} /> {createLabel}</button></div>
      <div className="erp-content-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:px-8">{children}</div>
    </section>
  </div>;
}

export default function AddVenda() {
  const navigate = useNavigate();
  const [clientes, setClientes] = useState([]);
  const [formas, setFormas] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [clienteId, setClienteId] = useState('');
  const [formaId, setFormaId] = useState('');
  const [itens, setItens] = useState([]);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([clientesService.getClientes(), formasPagamentoService.getFormasPagamento(localStorage.getItem('token')), produtosService.getProdutos()])
      .then(([listaClientes, listaFormas, listaProdutos]) => {
        if (!active) return;
        setClientes(listaClientes || []); setFormas(listaFormas || []); setProdutos(listaProdutos || []);
      })
      .catch((err) => { if (active) setError(err.message || 'Não foi possível carregar os cadastros da venda.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!modal) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [modal]);

  const cliente = clientes.find((item) => String(item.codCliente) === clienteId);
  const forma = formas.find((item) => String(item.codFormaPagamento) === formaId);
  const termo = search.trim().toLocaleLowerCase('pt-BR');
  const clientesFiltrados = useMemo(() => clientes.filter((item) => [item.cliente, item.cpf_cnpj, item.codCliente].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(termo))), [clientes, termo]);
  const produtosFiltrados = useMemo(() => produtos.filter((item) => [item.produto, item.codigoBarras, item.codProd].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(termo))), [produtos, termo]);
  const total = itens.reduce((sum, item) => sum + Number(item.quantidade || 0) * Number(item.valorUnitario || 0) - Number(item.desconto || 0), 0);
  const abrir = (name) => { setSearch(''); setModal(name); };
  const alterarItem = (index, campo, valor) => setItens((current) => current.map((item, position) => position === index ? { ...item, [campo]: valor } : item));

  const clienteCriado = async (created) => {
    const refreshed = await clientesService.getClientes();
    setClientes(refreshed || []);
    const selected = refreshed.find((item) => Number(item.codCliente) === Number(created?.codCliente));
    if (selected) { setClienteId(String(selected.codCliente)); setModal(null); }
    else { setModal('cliente'); setError('Cliente cadastrado. Selecione-o na lista para continuar.'); }
  };

  const produtoCriado = async (created) => {
    const refreshed = await produtosService.getProdutos();
    setProdutos(refreshed || []);
    setModal('produto');
    const selected = refreshed.find((item) => Number(item.codProd) === Number(created?.codProd));
    setError(selected && Number(selected.saldoProd || 0) <= 0 ? 'Produto cadastrado. Registre uma compra para gerar saldo antes de vendê-lo.' : 'Produto cadastrado. Selecione-o na lista.');
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!clienteId || !formaId || itens.length === 0) { setError('Selecione cliente, forma de pagamento e ao menos um produto.'); return; }
    if (itens.some((item) => !Number.isFinite(Number(item.quantidade)) || Number(item.quantidade) <= 0 || Number(item.quantidade) > Number(item.saldoProd || 0) || Number(item.valorUnitario) < 0 || Number(item.desconto) < 0 || Number(item.desconto) > Number(item.quantidade) * Number(item.valorUnitario))) {
      setError('Revise quantidade disponível, valor e desconto dos produtos.'); return;
    }
    setSaving(true);
    try {
      await vendasService.criar({ codCliente: Number(clienteId), codFormaPagamento: Number(formaId), itens: itens.map((item) => ({ codProd: item.codProd, quantidade: Number(item.quantidade), valorUnitario: Number(item.valorUnitario), desconto: Number(item.desconto || 0) })) });
      navigate('/vendas');
    } catch (err) { setError(err.message || 'Não foi possível salvar a venda.'); }
    finally { setSaving(false); }
  };

  return <AnimatedPage><div className="mx-auto min-h-screen w-full max-w-5xl bg-cream-paper px-4 pb-16 pt-24 sm:px-8">
    <form onSubmit={submit} className="space-y-6">
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <section className="rounded-[28px] border border-sandstone/70 bg-white p-5 sm:p-7"><div className="mb-5 flex items-center gap-3"><CircleDollarSign size={20} className="text-stone-gray" /><h2 className="text-lg font-semibold">Dados da venda</h2></div>
        <div className="grid gap-5 sm:grid-cols-2"><div><label className="text-sm font-medium">Cliente *</label><button type="button" onClick={() => abrir('cliente')} disabled={loading} className={`${inputClass} mt-2 flex items-center justify-between text-left disabled:opacity-50`}><span className={cliente ? 'text-ink-black' : 'text-stone-gray'}>{cliente?.cliente || 'Selecionar ou cadastrar cliente'}</span><Search size={17} /></button></div><div><label className="text-sm font-medium">Forma de pagamento *</label><button type="button" onClick={() => abrir('forma')} disabled={loading} className={`${inputClass} mt-2 flex items-center justify-between text-left disabled:opacity-50`}><span className={forma ? 'text-ink-black' : 'text-stone-gray'}>{forma?.formaPagamento || 'Selecionar ou cadastrar forma'}</span><Plus size={17} /></button></div></div>
      </section>
      <section className="rounded-[28px] border border-sandstone/70 bg-white p-5 sm:p-7"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Package size={20} className="text-stone-gray" /><h2 className="text-lg font-semibold">Produtos</h2></div><button type="button" onClick={() => abrir('produto')} disabled={loading} className="inline-flex items-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"><Plus size={16} /> Adicionar produto</button></div>
        {itens.length === 0 ? <div className="rounded-[22px] border border-dashed border-sandstone px-5 py-12 text-center"><Package size={28} className="mx-auto text-sandstone" /><p className="mt-3 text-sm text-stone-gray">Nenhum produto adicionado.</p></div> : <div className="erp-content-scroll overflow-x-auto rounded-2xl border border-sandstone/70"><table className="w-full min-w-[760px] text-sm"><thead className="bg-cream-paper/50"><tr><th className="px-4 py-3 text-left">Produto</th><th className="w-32 px-4 py-3 text-left">Quantidade</th><th className="w-40 px-4 py-3 text-left">Valor unitário</th><th className="w-36 px-4 py-3 text-left">Desconto</th><th className="w-32 px-4 py-3 text-right">Total</th><th className="w-14 px-4 py-3" /></tr></thead><tbody>{itens.map((item, index) => <tr key={item.codProd} className="border-t border-sandstone/60"><td className="px-4 py-4 font-medium">{item.produto}<span className="mt-1 block text-xs font-normal text-stone-gray">Disponível: {item.saldoProd}</span></td><td className="px-4 py-4"><input aria-label={`Quantidade de ${item.produto}`} className={inputClass} type="number" min="0.01" max={item.saldoProd} step="0.01" required value={item.quantidade} onChange={(event) => alterarItem(index, 'quantidade', event.target.value)} /></td><td className="px-4 py-4"><input aria-label={`Valor de ${item.produto}`} className={inputClass} type="number" min="0" step="0.01" required value={item.valorUnitario} onChange={(event) => alterarItem(index, 'valorUnitario', event.target.value)} /></td><td className="px-4 py-4"><input aria-label={`Desconto de ${item.produto}`} className={inputClass} type="number" min="0" step="0.01" value={item.desconto} onChange={(event) => alterarItem(index, 'desconto', event.target.value)} /></td><td className="px-4 py-4 text-right font-semibold">{moeda(item.quantidade * item.valorUnitario - item.desconto)}</td><td className="px-4 py-4"><button type="button" onClick={() => setItens((current) => current.filter((_, position) => position !== index))} aria-label={`Remover ${item.produto}`} className="rounded-lg p-2 text-stone-gray hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button></td></tr>)}</tbody></table></div>}
        <p className="mt-5 text-right text-lg font-semibold">Total: {moeda(total)}</p>
      </section>
      <div className="flex justify-end gap-3"><Link to="/vendas" className="rounded-full border border-sandstone px-6 py-3 text-sm">Cancelar</Link><button disabled={saving || loading} className="inline-flex items-center gap-2 rounded-full bg-ink-black px-6 py-3 text-sm text-white disabled:opacity-50">{saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} {saving ? 'Salvando...' : 'Salvar venda'}</button></div>
    </form>

    {modal === 'cliente' && <SelectorModal title="Selecionar cliente" subtitle="Busque um cliente ou cadastre um novo." icon={Building2} search={search} onSearch={setSearch} onClose={() => setModal(null)} onCreate={() => setModal('novo-cliente')} createLabel="Novo cliente">{clientesFiltrados.length === 0 ? <p className="py-12 text-center text-sm text-stone-gray">Nenhum cliente encontrado.</p> : clientesFiltrados.map((item) => <button key={item.codCliente} type="button" onClick={() => { setClienteId(String(item.codCliente)); setModal(null); }} className="flex w-full items-center justify-between gap-3 border-b border-sandstone/50 px-4 py-4 text-left hover:bg-cream-paper/40"><span><span className="block text-sm font-medium">{item.cliente}</span><span className="text-xs text-stone-gray">#{item.codCliente}{item.cpf_cnpj ? ` · ${item.cpf_cnpj}` : ''}</span></span><span className="text-xs font-semibold">Selecionar</span></button>)}</SelectorModal>}
    {modal === 'produto' && <SelectorModal title="Adicionar produto" subtitle="Escolha um produto disponível ou cadastre um novo." icon={Package} search={search} onSearch={setSearch} onClose={() => setModal(null)} onCreate={() => setModal('novo-produto')} createLabel="Novo produto">{produtosFiltrados.length === 0 ? <p className="py-12 text-center text-sm text-stone-gray">Nenhum produto encontrado.</p> : produtosFiltrados.map((item) => { const indisponivel = Number(item.saldoProd || 0) <= 0 || itens.some((selected) => selected.codProd === item.codProd); return <button key={item.codProd} type="button" disabled={indisponivel} onClick={() => { setItens((current) => [...current, { codProd: item.codProd, produto: item.produto, saldoProd: item.saldoProd, quantidade: '1', valorUnitario: item.precoVenda || 0, desconto: '0' }]); setModal(null); }} className="flex w-full items-center justify-between gap-3 border-b border-sandstone/50 px-4 py-4 text-left hover:bg-cream-paper/40 disabled:cursor-not-allowed disabled:opacity-40"><span><span className="block text-sm font-medium">{item.produto}</span><span className="text-xs text-stone-gray">#{item.codProd} · Saldo: {item.saldoProd || 0}</span></span><span className="text-xs font-semibold">{indisponivel ? 'Indisponível' : 'Adicionar'}</span></button>; })}</SelectorModal>}
    {modal === 'forma' && <FormaPagamentoSelector formas={formas} onClose={() => setModal(null)} onSelected={(item) => setFormaId(String(item.codFormaPagamento))} onCreated={(updated, item) => { setFormas(updated || []); setFormaId(String(item.codFormaPagamento)); }} />}
    {(modal === 'novo-cliente' || modal === 'novo-produto') && <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6"><section role="dialog" aria-modal="true" className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[32px] bg-white sm:max-h-[92vh] sm:rounded-[32px]"><header className="flex shrink-0 items-center justify-between bg-cream-paper px-6 py-5"><h2 className="text-xl font-semibold">{modal === 'novo-cliente' ? 'Novo cliente' : 'Novo produto'}</h2><button type="button" onClick={() => setModal(modal === 'novo-cliente' ? 'cliente' : 'produto')} aria-label="Fechar" className="rounded-full bg-white p-2.5"><X size={19} /></button></header><div className="erp-content-scroll min-h-0 flex-1 overflow-y-auto">{modal === 'novo-cliente' ? <AddCliente embedded onCancel={() => setModal('cliente')} onCreated={clienteCriado} /> : <AddProduto embedded onCancel={() => setModal('produto')} onCreated={produtoCriado} />}</div></section></div>}
  </div></AnimatedPage>;
}
