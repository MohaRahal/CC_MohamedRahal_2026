import { useEffect, useMemo, useState } from 'react';
import { FileText, Loader2, Package, Plus, Search, Trash2, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import AnimatedPage from './AnimatedPage';
import EntityDetailsModal from '../components/EntityDetailsModal';
import Toast from '../components/Toast';
import { comprasService } from '../services/comprasService';
import { confirmAction } from '../components/feedback';

const moeda = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const totalCompra = (compra) => Number(compra.totalProdutos || 0) + Number(compra.valorFreteNFe || 0) + Number(compra.valorSeguroNFe || 0);
const data = (valor) => valor ? new Date(`${valor}T00:00:00`).toLocaleDateString('pt-BR') : 'Não informado';
const compraKey = (compra) => `${compra.numNfe}-${compra.serie}-${compra.modelo}-${compra.codForn}`;

function InfoCard({ label, value, highlight = false }) {
  return (
    <div className={`rounded-[22px] border p-4 ${highlight ? 'border-fresh-grass/60 bg-fresh-grass/15' : 'border-hairline-mist/80 bg-white'}`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-gray">{label}</p>
      <p className="mt-2 break-words text-sm font-medium text-ink-black">{value || 'Não informado'}</p>
    </div>
  );
}

export default function Compras() {
  const [compras, setCompras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [deletingKey, setDeletingKey] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let active = true;
    const loadCompras = async () => {
      try {
        const result = await comprasService.listar();
        if (active) setCompras(result || []);
      } catch (error) {
        console.error('Erro ao carregar compras:', error);
        if (active) setToast({ type: 'error', message: error.message || 'Não foi possível carregar as compras.' });
      } finally {
        if (active) setLoading(false);
      }
    };
    loadCompras();
    return () => { active = false; };
  }, []);

  const filtradas = useMemo(() => {
    const termo = search.trim().toLocaleLowerCase('pt-BR');
    if (!termo) return compras;
    return compras.filter((compra) => [
      compra.numNfe,
      compra.serie,
      compra.fornecedor,
      compra.chaveAcessoNFe,
      compra.natOper,
    ].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(termo)));
  }, [compras, search]);

  const abrirDetalhes = async (compra) => {
    setSelected(compra);
    setDetailLoading(true);
    try {
      setSelected(await comprasService.buscar(compra));
    } catch (error) {
      console.error('Erro ao carregar detalhes da compra:', error);
      setToast({ type: 'error', message: error.message || 'Não foi possível carregar os detalhes.' });
    } finally {
      setDetailLoading(false);
    }
  };

  const excluir = async (event, compra) => {
    event.stopPropagation();
    const confirmed = await confirmAction(
      `Excluir a compra da NF-e ${compra.numNfe}? As parcelas também serão excluídas.`,
      { title: 'Excluir compra', confirmLabel: 'Sim, excluir' },
    );
    if (!confirmed) return;

    const key = compraKey(compra);
    try {
      setDeletingKey(key);
      await comprasService.excluir(compra);
      setCompras((current) => current.filter((item) => compraKey(item) !== key));
      if (selected && compraKey(selected) === key) setSelected(null);
      setToast({ type: 'success', message: 'Compra excluída com sucesso.' });
    } catch (error) {
      console.error('Erro ao excluir compra:', error);
      setToast({ type: 'error', message: error.message || 'Não foi possível excluir a compra.' });
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <AnimatedPage>
      <div className="min-h-screen bg-[#fafafa] px-2 pb-12 pt-24 font-sans text-gray-800 sm:px-4">
        <div className="w-full">
          <div className="mb-8 flex justify-end">
            <Link to="/compras/nova" className="flex items-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white shadow-md transition-all hover:bg-carbon">
              <Plus size={16} /> Nova Compra
            </Link>
          </div>

          <div className="relative mb-6">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por NF-e, fornecedor, natureza ou chave de acesso..."
              className="w-full rounded-lg border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm transition-all focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white shadow-sm">
            {loading ? (
              <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-gray-400" size={24} /></div>
            ) : (
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/50">
                    <th className="w-28 px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">NF-e</th>
                    <th className="px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">Fornecedor</th>
                    <th className="px-6 py-4 text-xs font-medium uppercase tracking-wider text-gray-500">Entrada</th>
                    <th className="px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Total</th>
                    <th className="w-20 px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtradas.length === 0 ? (
                    <tr><td colSpan="5" className="py-16 text-center text-sm text-gray-500">Nenhuma compra encontrada.</td></tr>
                  ) : filtradas.map((compra) => {
                    const key = compraKey(compra);
                    return (
                      <tr key={key} onClick={() => abrirDetalhes(compra)} className="group cursor-pointer transition-colors hover:bg-gray-50/80" title="Clique para ver os detalhes">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500"><FileText size={17} /></span>
                            <div><p className="text-sm font-medium text-gray-800">{compra.numNfe}</p><p className="mt-0.5 text-xs text-gray-400">Série {compra.serie} · Mod. {compra.modelo}</p></div>
                          </div>
                        </td>
                        <td className="px-6 py-4"><p className="text-[13px] font-medium text-gray-700">{compra.fornecedor || 'Não informado'}</p><p className="mt-0.5 max-w-64 truncate text-xs text-gray-400">{compra.natOper || 'Natureza não informada'}</p></td>
                        <td className="px-6 py-4 text-[13px] text-gray-600">{data(compra.dataEntNfe)}</td>
                        <td className="px-6 py-4 text-right text-[13px] font-semibold text-gray-800">{moeda(totalCompra(compra))}</td>
                        <td className="px-6 py-4 text-right">
                          <button type="button" onClick={(event) => excluir(event, compra)} disabled={deletingKey === key} className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50" title="Excluir compra">
                            {deletingKey === key ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {selected && (
        <EntityDetailsModal
          title={`NF-e ${selected.numNfe}`}
          subtitle="Detalhes da compra"
          onClose={() => setSelected(null)}
          fields={detailLoading ? [
            { label: 'Carregando', value: 'Buscando os dados completos da compra...', fullWidth: true },
          ] : [
            { label: 'Fornecedor', value: selected.fornecedor, fullWidth: true },
            { label: 'Série / Modelo', value: `${selected.serie} / ${selected.modelo}` },
            { label: 'Emissão', value: data(selected.dataEmitNfe) },
            { label: 'Entrada', value: data(selected.dataEntNfe) },
            { label: 'Condição de pagamento', value: selected.condPagamento },
            { label: 'Produtos', value: moeda(selected.totalProdutos) },
            { label: 'Frete', value: moeda(selected.valorFreteNFe) },
            { label: 'Seguro', value: moeda(selected.valorSeguroNFe) },
            { label: 'Total da compra', value: moeda(totalCompra(selected)), fullWidth: true },
          ]}
          tabs={detailLoading ? [] : [
            {
              id: 'produtos',
              label: 'Produtos',
              count: selected.itens?.length || 0,
              content: (
                <div>
                  <div className="mb-5 flex items-center gap-3"><Package size={18} className="text-stone-gray" /><div><h3 className="text-base font-semibold">Produtos da compra</h3><p className="text-sm text-stone-gray">Itens recebidos nesta nota.</p></div></div>
                  <div className="overflow-x-auto rounded-2xl border border-sandstone/70">
                    <table className="w-full min-w-[620px]">
                      <thead><tr><th className="px-4 py-3 text-left">Produto</th><th className="px-4 py-3 text-right">Quantidade</th><th className="px-4 py-3 text-right">Valor unitário</th><th className="px-4 py-3 text-right">Desconto</th><th className="px-4 py-3 text-right">Total</th></tr></thead>
                      <tbody>{selected.itens?.length ? selected.itens.map((item) => (
                        <tr key={item.codProd} className="border-t border-sandstone/60"><td className="px-4 py-3"><p className="text-sm font-medium">{item.produto}</p><p className="text-xs text-stone-gray">#{item.codProd}</p></td><td className="px-4 py-3 text-right text-sm">{item.quantidade}</td><td className="px-4 py-3 text-right text-sm">{moeda(item.valorUnitario)}</td><td className="px-4 py-3 text-right text-sm">{moeda(item.desconto)}</td><td className="px-4 py-3 text-right text-sm font-medium">{moeda(item.total)}</td></tr>
                      )) : <tr><td colSpan="5" className="px-4 py-10 text-center text-sm text-stone-gray">Nenhum produto cadastrado.</td></tr>}</tbody>
                    </table>
                  </div>
                </div>
              ),
            },
            {
              id: 'transporte',
              label: 'Transporte',
              content: (
                <div><div className="mb-5 flex items-center gap-3"><Truck size={18} className="text-stone-gray" /><div><h3 className="text-base font-semibold">Transporte e volumes</h3><p className="text-sm text-stone-gray">Dados de entrega vinculados à nota.</p></div></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <InfoCard label="Transportador" value={selected.transportador} /><InfoCard label="Veículo" value={selected.veiculo} />
                    <InfoCard label="Quantidade de volumes" value={selected.qtdadeVol} /><InfoCard label="Espécie" value={selected.especieVol} />
                    <InfoCard label="Marca dos volumes" value={selected.marcaVol} /><InfoCard label="Numeração" value={selected.numVol} />
                    <InfoCard label="Peso bruto" value={selected.pesoBrutoVol ? `${selected.pesoBrutoVol} kg` : null} /><InfoCard label="Peso líquido" value={selected.pesoLiqVol ? `${selected.pesoLiqVol} kg` : null} />
                  </div>
                </div>
              ),
            },
          ]}
        />
      )}

      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
    </AnimatedPage>
  );
}
