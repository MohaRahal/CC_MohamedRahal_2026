import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Loader2, Package, Plus, Search } from 'lucide-react';
import AnimatedPage from './AnimatedPage';
import EntityDetailsModal from '../components/EntityDetailsModal';
import { vendasService } from '../services/vendasService';

const moeda = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const data = (valor) => valor ? new Date(`${valor}T12:00:00`).toLocaleDateString('pt-BR') : 'Não informado';

export default function Vendas() {
  const [vendas, setVendas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    vendasService.listar()
      .then((result) => { if (active) setVendas(Array.isArray(result) ? result : []); })
      .catch((err) => { if (active) setError(err.message || 'Não foi possível carregar as vendas.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtradas = useMemo(() => {
    const termo = search.trim().toLocaleLowerCase('pt-BR');
    if (!termo) return vendas;
    return vendas.filter((venda) => [venda.id, venda.cliente, venda.formaPagamento]
      .some((valor) => String(valor || '').toLocaleLowerCase('pt-BR').includes(termo)));
  }, [search, vendas]);

  const abrirDetalhes = async (venda) => {
    setSelected(venda);
    setDetailLoading(true);
    setError('');
    try { setSelected(await vendasService.buscar(venda.id)); }
    catch (err) { setSelected(null); setError(err.message || 'Não foi possível abrir a venda.'); }
    finally { setDetailLoading(false); }
  };

  const itens = selected?.itens || [];
  const totalSelecionado = itens.reduce((total, item) => total + Number(item.quantidade) * Number(item.valorUnitario) - Number(item.desconto), 0);

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-cream-paper px-2 pb-12 pt-24 font-sans text-ink-black sm:px-4">
        <div className="w-full">
          <div className="mb-8 flex justify-end">
            <Link to="/vendas/nova" className="inline-flex items-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white hover:bg-carbon">
              <Plus size={16} /> Nova venda
            </Link>
          </div>

          <div className="relative mb-6">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-gray" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por venda, cliente ou pagamento..." aria-label="Buscar vendas" className="w-full rounded-xl border border-sandstone bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-ink-black" />
          </div>

          {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{error}</p>}

          <div className="overflow-x-auto rounded-[22px] border border-sandstone bg-white">
            {loading ? <div className="flex items-center justify-center gap-3 py-20 text-sm text-stone-gray"><Loader2 size={20} className="animate-spin" /> Carregando vendas...</div> : (
              <table className="w-full min-w-[800px] border-collapse text-left">
                <thead><tr className="border-b border-sandstone/70 bg-cream-paper/50 text-xs font-medium uppercase tracking-wider text-stone-gray">
                  <th className="w-24 px-6 py-4">Venda</th><th className="px-6 py-4">Cliente</th><th className="px-6 py-4">Pagamento</th><th className="w-32 px-6 py-4">Data</th><th className="w-36 px-6 py-4 text-right">Total</th><th className="w-24 px-6 py-4 text-right">Ações</th>
                </tr></thead>
                <tbody className="divide-y divide-sandstone/50">
                  {filtradas.length === 0 ? <tr><td colSpan="6" className="px-6 py-16 text-center text-sm text-stone-gray">{search ? 'Nenhuma venda encontrada para essa busca.' : 'Nenhuma venda cadastrada.'}</td></tr> : filtradas.map((venda) => (
                    <tr key={venda.id} className="transition-colors hover:bg-cream-paper/40">
                      <td className="px-6 py-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-paper text-stone-gray"><FileText size={17} /></span><span className="text-sm font-medium">#{venda.id}</span></div></td>
                      <td className="px-6 py-4 text-sm font-medium">{venda.cliente || 'Não informado'}</td>
                      <td className="px-6 py-4 text-sm text-stone-gray">{venda.formaPagamento || 'Não informado'}</td>
                      <td className="px-6 py-4 text-sm text-stone-gray">{data(venda.dataVenda)}</td>
                      <td className="px-6 py-4 text-right text-sm font-semibold">{moeda(venda.total)}</td>
                      <td className="px-6 py-4 text-right"><button type="button" onClick={() => abrirDetalhes(venda)} className="rounded-full border border-sandstone px-3 py-2 text-xs font-medium hover:bg-cream-paper" aria-label={`Ver detalhes da venda ${venda.id}`}>Ver detalhes</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {selected && <EntityDetailsModal
        title={`Venda #${selected.id}`}
        subtitle="Detalhes da venda"
        onClose={() => setSelected(null)}
        fields={detailLoading ? [{ label: 'Carregando', value: 'Buscando os produtos da venda...', fullWidth: true }] : [
          { label: 'Cliente', value: selected.cliente, fullWidth: true },
          { label: 'Forma de pagamento', value: selected.formaPagamento },
          { label: 'Data', value: data(selected.dataVenda) },
          { label: 'Total dos produtos', value: moeda(totalSelecionado), fullWidth: true },
        ]}
        tabs={detailLoading ? [] : [{ id: 'produtos', label: 'Produtos', count: itens.length, content: (
          <div><div className="mb-5 flex items-center gap-3"><Package size={18} className="text-stone-gray" /><h3 className="text-base font-semibold">Produtos da venda</h3></div>
            <div className="overflow-x-auto rounded-2xl border border-sandstone/70"><table className="w-full min-w-[600px] text-sm"><thead className="bg-cream-paper/50"><tr><th className="px-4 py-3 text-left">Produto</th><th className="px-4 py-3 text-right">Quantidade</th><th className="px-4 py-3 text-right">Valor unitário</th><th className="px-4 py-3 text-right">Desconto</th><th className="px-4 py-3 text-right">Total</th></tr></thead><tbody>{itens.map((item) => <tr key={item.codProd} className="border-t border-sandstone/60"><td className="px-4 py-3 font-medium">{item.produto}</td><td className="px-4 py-3 text-right">{item.quantidade}</td><td className="px-4 py-3 text-right">{moeda(item.valorUnitario)}</td><td className="px-4 py-3 text-right">{moeda(item.desconto)}</td><td className="px-4 py-3 text-right font-semibold">{moeda(item.quantidade * item.valorUnitario - item.desconto)}</td></tr>)}</tbody></table></div>
          </div>
        ) }]} />}
    </AnimatedPage>
  );
}
