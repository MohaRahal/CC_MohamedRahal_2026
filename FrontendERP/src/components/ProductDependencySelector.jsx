import { useEffect, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { marcasService } from '../services/marcasService';
import { gruposService } from '../services/gruposService';
import { unidadeMedidasService } from '../services/unidadeMedidasService';

const configs = {
  marca: { title: 'Marca', label: 'marca', id: 'codMarca', listar: () => marcasService.getMarcas(), criar: (value) => marcasService.createMarca({ marca: value }) },
  grupo: { title: 'Grupo', label: 'grupo', id: 'codGrupo', listar: () => gruposService.getGrupos(), criar: (value) => gruposService.createGrupo({ grupo: value }) },
  unidade: { title: 'Unidade de medida', label: 'unidade', id: 'codUnidade', listar: () => unidadeMedidasService.getUnidades(localStorage.getItem('token')), criar: (value) => unidadeMedidasService.createUnidade(localStorage.getItem('token'), { unidade: value }) },
};

export default function ProductDependencySelector({ kind, onClose, onSelect }) {
  const config = configs[kind];
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [mode, setMode] = useState('list');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    config.listar().then((data) => setItems(data || [])).catch((err) => setError(err.message));
  }, [config]);

  const create = async (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const created = await config.criar(name.trim());
      const refreshed = await config.listar();
      const selected = refreshed.find((item) => Number(item[config.id]) === Number(created?.[config.id]))
        || [...refreshed].reverse().find((item) => item[config.label]?.toLocaleLowerCase('pt-BR') === name.trim().toLocaleLowerCase('pt-BR'));
      if (!selected) throw new Error(`Cadastro realizado. Selecione ${config.title.toLowerCase()} na lista.`);
      onSelect(selected, refreshed);
      onClose();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  const filtered = items.filter((item) => String(item[config.label] || '').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));

  return <div className="fixed inset-0 z-[100] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[30px] bg-white sm:rounded-[30px]">
      <header className="flex items-center justify-between gap-4 bg-cream-paper px-6 py-6"><div><p className="text-xs uppercase tracking-wider text-stone-gray">Cadastro de produto</p><h2 className="mt-1 text-xl font-semibold">{mode === 'list' ? `Selecionar ${config.title.toLowerCase()}` : `Nova ${config.title.toLowerCase()}`}</h2></div><button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full bg-white p-2.5"><X size={18} /></button></header>
      {error && <p role="alert" className="mx-6 mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {mode === 'list' ? <><div className="flex gap-3 p-6"><div className="relative flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-gray" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar..." className="w-full rounded-xl border border-sandstone bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-ink-black" autoFocus /></div><button type="button" onClick={() => setMode('create')} className="inline-flex items-center gap-2 rounded-full bg-ink-black px-4 py-2 text-sm text-white"><Plus size={16} /> Novo</button></div><div className="min-h-0 overflow-y-auto px-6 pb-6">{filtered.map((item) => <button type="button" key={item[config.id]} onClick={() => { onSelect(item, items); onClose(); }} className="flex w-full items-center justify-between border-b border-sandstone/60 p-4 text-left text-sm hover:bg-cream-paper/40"><span>{item[config.label]}</span><Check size={16} /></button>)}{filtered.length === 0 && <p className="py-8 text-center text-sm text-stone-gray">Nenhum registro encontrado.</p>}</div></> : <form onSubmit={create} className="space-y-5 p-6"><label className="block text-sm font-medium">Nome<input value={name} onChange={(event) => setName(event.target.value)} required autoFocus className="mt-2 w-full rounded-xl border border-sandstone bg-gray-50 px-4 py-3 text-sm outline-none focus:border-ink-black" /></label><div className="flex justify-end gap-3"><button type="button" onClick={() => setMode('list')} className="rounded-full border border-sandstone px-5 py-2.5 text-sm">Voltar</button><button disabled={saving} className="rounded-full bg-ink-black px-5 py-2.5 text-sm text-white disabled:opacity-50">{saving ? 'Salvando...' : 'Salvar e selecionar'}</button></div></form>}
    </section>
  </div>;
}
