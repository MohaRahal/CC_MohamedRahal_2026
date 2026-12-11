import { useEffect, useMemo, useState } from 'react';
import { CarFront, Check, CircleDollarSign, Loader2, Plus, Save, Search, Trash2, Truck, X } from 'lucide-react';
import { notify } from './feedback';
import { CreateTransportadorModal } from './VehicleDependencyModals';
import AddVeiculo from '../pages/subpages/AddVeiculo';
import { formasPagamentoService } from '../services/formasPagamentoService';
import { condicoesPagamentosService } from '../services/condicoesPagamentosService';

const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black disabled:opacity-60';

const distribuirPercentuais = (quantidade) => {
  const centesimosPorParcela = Math.floor(10000 / quantidade);
  const centesimosRestantes = 10000 % quantidade;
  return Array.from({ length: quantidade }, (_, index) =>
    (centesimosPorParcela + (index < centesimosRestantes ? 1 : 0)) / 100);
};

function ModalShell({ title, subtitle, icon: Icon, onClose, children, nested = false }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event) => { if (event.key === 'Escape' && !nested) onClose(); };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [nested, onClose]);

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !nested) onClose(); }}>
      <section role="dialog" aria-modal="true" className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[32px] bg-white sm:max-h-[88vh] sm:rounded-[32px]">
        <header className="relative overflow-hidden bg-cream-paper px-6 py-6 sm:px-8">
          <div className="absolute -right-10 -top-14 h-40 w-40 rounded-full bg-fresh-grass/60" aria-hidden="true" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-fresh-grass"><Icon size={21} /></span>
              <div><h2 className="text-2xl font-semibold text-ink-black">{title}</h2><p className="mt-1 text-sm text-stone-gray">{subtitle}</p></div>
            </div>
            <button type="button" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-stone-gray hover:bg-ink-black hover:text-white" aria-label="Fechar"><X size={19} /></button>
          </div>
        </header>
        <div className="erp-content-scroll min-h-0 flex-1 overflow-y-auto p-5 sm:p-8">{children}</div>
      </section>
    </div>
  );
}

export function FormaPagamentoSelector({ formas, onClose, onSelected, onCreated }) {
  const [mode, setMode] = useState('list');
  const [search, setSearch] = useState('');
  const [nome, setNome] = useState('');
  const [saving, setSaving] = useState(false);
  const filtered = formas.filter((item) => (item.formaPagamento || '').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')));

  const submit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      const result = await formasPagamentoService.createFormaPagamento(token, { formaPagamento: nome.trim(), ativo: true });
      const refreshed = await formasPagamentoService.getFormasPagamento(token);
      const created = refreshed.find((item) => item.codFormaPagamento === Number(result?.codFormaPagamento))
        || [...refreshed].reverse().find((item) => item.formaPagamento === nome.trim());
      if (!created) throw new Error('A forma foi criada, mas não pôde ser selecionada.');
      onCreated(refreshed, created);
      notify('Forma de pagamento cadastrada e selecionada.', 'success');
      onClose();
    } catch (error) {
      notify(error.message || 'Não foi possível cadastrar a forma de pagamento.', 'error');
    } finally { setSaving(false); }
  };

  return (
    <ModalShell title={mode === 'list' ? 'Formas de pagamento' : 'Nova forma de pagamento'} subtitle="Selecione uma opção ou faça um cadastro rápido." icon={CircleDollarSign} onClose={onClose}>
      {mode === 'list' ? <>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar forma..." className={`${inputClass} pl-11`} autoFocus /></div>
          <button type="button" onClick={() => setMode('create')} className="inline-flex items-center justify-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white"><Plus size={16} /> Nova forma</button>
        </div>
        <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100">
          {filtered.length === 0 ? <p className="px-5 py-12 text-center text-sm text-stone-gray">Nenhuma forma encontrada.</p> : filtered.map((forma) => (
            <button key={forma.codFormaPagamento} type="button" onClick={() => { onSelected(forma); onClose(); }} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-gray-50">
              <span className="text-sm font-medium text-gray-900">{forma.formaPagamento}</span><span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600"><Check size={14} /> Selecionar</span>
            </button>
          ))}
        </div>
      </> : (
        <form onSubmit={submit} className="grid gap-6">
          <div className="grid gap-2"><label>Nome da forma de pagamento <span className="text-red-500">*</span></label><input value={nome} onChange={(event) => setNome(event.target.value)} required className={inputClass} placeholder="Ex: PIX" autoFocus /></div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-5"><button type="button" onClick={() => setMode('list')} className="px-5 py-2.5 text-sm">Voltar</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm text-white">{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salvar</button></div>
        </form>
      )}
    </ModalShell>
  );
}

export function CondicaoPagamentoSelector({ condicoes, formas, onClose, onSelected, onCreated }) {
  const [mode, setMode] = useState('list');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ condPagamento: '', juros: '0', multa: '0', desconto: '0' });
  const [parcelas, setParcelas] = useState([{ diasVencimento: '30', codFormaPagamento: '' }]);
  const filtered = condicoes.filter((item) => (item.condPagamento || '').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')));

  const addParcela = () => setParcelas((current) => [...current, { diasVencimento: '', codFormaPagamento: '' }]);
  const changeParcela = (index, field, value) => setParcelas((current) => current.map((item, position) => position === index ? { ...item, [field]: value } : item));
  const percentuais = distribuirPercentuais(parcelas.length);

  const submit = async (event) => {
    event.preventDefault();
    if (parcelas.some((item, index) => item.diasVencimento === '' || Number(item.diasVencimento) < 0 || !item.codFormaPagamento || (index > 0 && Number(item.diasVencimento) <= Number(parcelas[index - 1].diasVencimento)))) {
      notify('Revise os prazos e as formas das parcelas.', 'error'); return;
    }
    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      const payload = {
        condPagamento: form.condPagamento.trim(), qtdParcelas: parcelas.length, ativo: true,
        juros: Number(form.juros || 0), multa: Number(form.multa || 0), desconto: Number(form.desconto || 0),
        parcelas: parcelas.map((item, index) => ({ numeroParcela: index + 1, diasVencimento: Number(item.diasVencimento), codFormaPagamento: Number(item.codFormaPagamento), percentual: percentuais[index] })),
      };
      const result = await condicoesPagamentosService.createCondicaoPagamento(token, payload);
      const refreshed = await condicoesPagamentosService.getCondicoesPagamentos(token);
      const created = refreshed.find((item) => item.codCondPagamento === Number(result?.codCondPagamento))
        || [...refreshed].reverse().find((item) => item.condPagamento === payload.condPagamento);
      if (!created) throw new Error('A condição foi criada, mas não pôde ser selecionada.');
      onCreated(refreshed, created);
      notify('Condição de pagamento cadastrada e selecionada.', 'success');
      onClose();
    } catch (error) { notify(error.message || 'Não foi possível cadastrar a condição.', 'error'); }
    finally { setSaving(false); }
  };

  return (
    <ModalShell title={mode === 'list' ? 'Condições de pagamento' : 'Nova condição de pagamento'} subtitle="Selecione uma condição ou defina parcelas e percentuais." icon={CircleDollarSign} onClose={onClose}>
      {mode === 'list' ? <>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar condição..." className={`${inputClass} pl-11`} autoFocus /></div><button type="button" onClick={() => setMode('create')} className="inline-flex items-center justify-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm text-white"><Plus size={16} /> Nova condição</button></div>
        <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100">{filtered.length === 0 ? <p className="px-5 py-12 text-center text-sm text-stone-gray">Nenhuma condição encontrada.</p> : filtered.map((item) => <button key={item.codCondPagamento} type="button" onClick={() => { onSelected(item); onClose(); }} className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-gray-50"><span><span className="block text-sm font-medium">{item.condPagamento}</span><span className="mt-1 block text-xs text-stone-gray">{item.qtdParcelas} parcela(s)</span></span><Check size={15} /></button>)}</div>
      </> : (
        <form onSubmit={submit} className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-4"><div className="grid gap-2 sm:col-span-4"><label>Descrição <span className="text-red-500">*</span></label><input value={form.condPagamento} onChange={(event) => setForm((current) => ({ ...current, condPagamento: event.target.value }))} required className={inputClass} placeholder="Ex: 30/60 dias" /></div>{['juros', 'multa', 'desconto'].map((field) => <div key={field} className="grid gap-2"><label className="capitalize">{field} (%)</label><input type="number" min="0" step="0.01" value={form[field]} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} className={inputClass} /></div>)}</div>
          <div><div className="mb-3 flex items-center justify-between"><div><h3 className="text-sm font-semibold">Parcelas</h3><p className="text-xs text-stone-gray">Total: 100,00%</p></div><button type="button" onClick={addParcela} className="inline-flex items-center gap-1 rounded-full border px-3 py-2 text-xs"><Plus size={14} /> Parcela</button></div><div className="grid gap-3">{parcelas.map((item, index) => <div key={index} className="grid gap-3 rounded-2xl bg-cream-paper/50 p-3 sm:grid-cols-[70px_1fr_1fr_44px]"><input type="number" min="0" value={item.diasVencimento} onChange={(event) => changeParcela(index, 'diasVencimento', event.target.value)} className={inputClass} aria-label={`Dias da parcela ${index + 1}`} /><select value={item.codFormaPagamento} onChange={(event) => changeParcela(index, 'codFormaPagamento', event.target.value)} required className={inputClass}><option value="">Forma</option>{formas.map((forma) => <option key={forma.codFormaPagamento} value={forma.codFormaPagamento}>{forma.formaPagamento}</option>)}</select><div className={`${inputClass} flex items-center justify-end font-medium text-ink-black`} aria-label={`Percentual da parcela ${index + 1}`}>{percentuais[index].toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</div><button type="button" onClick={() => setParcelas((current) => current.filter((_, position) => position !== index))} disabled={parcelas.length === 1} className="flex items-center justify-center text-red-500 disabled:opacity-30"><Trash2 size={17} /></button></div>)}</div></div>
          <div className="flex justify-end gap-3 border-t pt-5"><button type="button" onClick={() => setMode('list')} className="px-5 py-2.5 text-sm">Voltar</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm text-white">{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salvar</button></div>
        </form>
      )}
    </ModalShell>
  );
}

export function TransportadorSelector({ transportadores, onClose, onSelected, onCreated }) {
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const filtered = useMemo(() => transportadores.filter((item) => [item.transportador, item.apelido_NomeFantasia, item.cpf_cnpjTransp].some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')))), [search, transportadores]);
  return <>
    <ModalShell title="Selecionar transportador" subtitle="Escolha o transportador para carregar somente os veículos vinculados." icon={Truck} onClose={onClose} nested={createOpen}>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar transportador..." className={`${inputClass} pl-11`} autoFocus /></div><button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm text-white"><Plus size={16} /> Novo transportador</button></div>
      <button type="button" onClick={() => { onSelected(null); onClose(); }} className="mb-3 w-full rounded-2xl border border-dashed border-sandstone px-5 py-4 text-left text-sm text-stone-gray hover:bg-cream-paper/40">Continuar sem transportador</button>
      <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100">{filtered.length === 0 ? <p className="px-5 py-12 text-center text-sm text-stone-gray">Nenhum transportador encontrado.</p> : filtered.map((item) => <button key={item.codTransp} type="button" onClick={() => { onSelected(item); onClose(); }} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-gray-50"><span><span className="block text-sm font-medium">{item.transportador}</span><span className="mt-1 block text-xs text-stone-gray">{item.apelido_NomeFantasia || `Código #${item.codTransp}`}</span></span><Check size={15} /></button>)}</div>
    </ModalShell>
    {createOpen && <CreateTransportadorModal onClose={() => setCreateOpen(false)} onCreated={(created) => { onCreated(created); setCreateOpen(false); onClose(); }} />}
  </>;
}

export function VeiculoSelector({ veiculos, transportador, selectedId, onClose, onSelected, onCreated }) {
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return veiculos.filter((item) => [item.placaMercosul, item.placaVeiculo, item.modelo?.modelo, item.codVeiculo]
      .some((value) => String(value || '').toLocaleLowerCase('pt-BR').includes(term)));
  }, [search, veiculos]);

  return <>
    <ModalShell title="Selecionar veículo" subtitle={`Veículos de ${transportador.transportador}.`} icon={CarFront} onClose={onClose} nested={createOpen}>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar placa, modelo ou código..." className={`${inputClass} pl-11`} autoFocus /></div>
        <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-full bg-ink-black px-5 py-2.5 text-sm font-medium text-white hover:bg-carbon"><Plus size={16} /> Novo veículo</button>
      </div>
      <button type="button" onClick={() => { onSelected(null); onClose(); }} className="mb-3 w-full rounded-2xl border border-dashed border-sandstone px-5 py-4 text-left text-sm text-stone-gray hover:bg-cream-paper/40">Continuar sem veículo</button>
      <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100">
        {filtered.length === 0 ? <p className="px-5 py-12 text-center text-sm text-stone-gray">Nenhum veículo encontrado para este transportador.</p> : filtered.map((veiculo) => {
          const selected = String(veiculo.codVeiculo) === String(selectedId);
          return <button key={veiculo.codVeiculo} type="button" onClick={() => { onSelected(veiculo); onClose(); }} className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-gray-50 ${selected ? 'bg-fresh-grass/15' : ''}`}>
            <span className="min-w-0"><span className="block truncate text-sm font-semibold text-ink-black">{veiculo.placaMercosul || veiculo.placaVeiculo || `Veículo #${veiculo.codVeiculo}`}</span><span className="mt-1 block truncate text-xs text-stone-gray">{[veiculo.modelo?.modelo, veiculo.placaMercosul && veiculo.placaVeiculo ? `Placa antiga ${veiculo.placaVeiculo}` : null, `Código #${veiculo.codVeiculo}`].filter(Boolean).join(' · ')}</span></span>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-gray-600"><Check size={14} /> {selected ? 'Selecionado' : 'Selecionar'}</span>
          </button>;
        })}
      </div>
    </ModalShell>
    {createOpen && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6">
      <section role="dialog" aria-modal="true" aria-labelledby="novo-veiculo-title" className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[32px] bg-white sm:max-h-[92vh] sm:rounded-[32px]">
        <header className="flex shrink-0 items-center justify-between gap-4 bg-cream-paper px-6 py-5 sm:px-8"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-gray">Cadastro durante a compra</p><h2 id="novo-veiculo-title" className="mt-1 text-2xl font-semibold text-ink-black">Novo veículo</h2></div><button type="button" onClick={() => setCreateOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-stone-gray hover:text-ink-black" aria-label="Fechar"><X size={19} /></button></header>
        <div className="erp-content-scroll min-h-0 flex-1 overflow-y-auto"><AddVeiculo embedded linkedTransportadorId={String(transportador.codTransp)} onCancel={() => setCreateOpen(false)} onCreated={(created) => { onCreated(created); setCreateOpen(false); onClose(); }} /></div>
      </section>
    </div>}
  </>;
}
