import { useEffect, useState } from 'react';
import { Building2, CarFront, Check, Edit2, Loader2, Plus, Save, Search, Tags, X } from 'lucide-react';
import { notify } from './feedback';
import { cidadesService } from '../services/cidadesService';
import { marcasService } from '../services/marcasService';
import { modelosService } from '../services/modelosService';
import { transportadoresService } from '../services/transportadoresService';

const emptyTransportador = {
  transportador: '', apelido_NomeFantasia: '', tipoPessoa: '', cpf_cnpjTransp: '',
  inscEstTransp: '', email: '', fone: '', site: '', ender: '', numero: '',
  complemento: '', bairro: '', cep: '', codCidade: '', ativo: true,
};

function ModalShell({ title, subtitle, icon: Icon, onClose, children, closeOnEscape = true, zClass = 'z-[90]' }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => { if (event.key === 'Escape' && closeOnEscape) onClose(); };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [closeOnEscape, onClose]);

  return (
    <div
      className={`fixed inset-0 ${zClass} flex items-end justify-center bg-ink-black/45 p-0 backdrop-blur-[5px] sm:items-center sm:p-6`}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section role="dialog" aria-modal="true" className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[32px] bg-white shadow-2xl sm:max-h-[88vh] sm:rounded-[32px]">
        <header className="relative overflow-hidden bg-cream-paper px-6 py-6 sm:px-8">
          <div className="absolute -right-10 -top-14 h-40 w-40 rounded-full bg-fresh-grass/60" aria-hidden="true" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-fresh-grass text-ink-black"><Icon size={21} /></span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-gray">Cadastro dependente</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink-black">{title}</h2>
                <p className="mt-1 text-sm text-stone-gray">{subtitle}</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-stone-gray transition-colors hover:bg-ink-black hover:text-white">
              <X size={19} />
            </button>
          </div>
        </header>
        <div className="erp-content-scroll min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-6 sm:p-8">{children}</div>
      </section>
    </div>
  );
}

function MarcaManagerModal({ marcas, setMarcas, onClose, onSelected }) {
  const [mode, setMode] = useState('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [marcaNome, setMarcaNome] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredMarcas = marcas.filter((marca) =>
    (marca.marca || '').toLocaleLowerCase('pt-BR').includes(searchTerm.trim().toLocaleLowerCase('pt-BR')),
  );

  const openCreate = () => {
    setMarcaNome('');
    setEditingId(null);
    setMode('create');
  };

  const openEdit = (marca) => {
    setMarcaNome(marca.marca || '');
    setEditingId(marca.codMarca);
    setMode('edit');
  };

  const submit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      if (mode === 'create') {
        const created = await marcasService.createMarca({ marca: marcaNome.trim() });
        const newMarca = { codMarca: Number(created?.codMarca), marca: marcaNome.trim() };
        setMarcas((current) => [...current, newMarca].sort((a, b) => a.marca.localeCompare(b.marca, 'pt-BR')));
        onSelected(newMarca);
        notify('Marca cadastrada e selecionada.', 'success');
        onClose();
      } else {
        await marcasService.updateMarca(editingId, { marca: marcaNome.trim() });
        setMarcas((current) => current.map((marca) =>
          marca.codMarca === editingId ? { ...marca, marca: marcaNome.trim() } : marca));
        notify('Marca atualizada com sucesso.', 'success');
        setMode('list');
      }
    } catch (error) {
      console.error('Erro ao salvar marca dependente:', error);
      notify(error.message || 'Não foi possível salvar a marca.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black';

  return (
    <ModalShell
      title={mode === 'list' ? 'Marcas Cadastradas' : mode === 'create' ? 'Nova Marca' : 'Editar Marca'}
      subtitle="Selecione a marca que pertence ao modelo."
      icon={Tags}
      onClose={onClose}
      zClass="z-[100]"
    >
      {mode === 'list' ? (
        <div className="grid gap-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Pesquisar marca..." className={`${inputClass} pl-11`} autoFocus />
            </div>
            <button type="button" onClick={openCreate} className="flex items-center justify-center gap-2 rounded-xl bg-ink-black px-5 py-3 text-sm font-medium text-white hover:bg-carbon">
              <Plus size={16} /> Nova Marca
            </button>
          </div>

          <div className="max-h-[48vh] divide-y divide-gray-100 overflow-y-auto rounded-2xl border border-gray-100">
            {filteredMarcas.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-gray-500">Nenhuma marca encontrada.</p>
            ) : filteredMarcas.map((marca) => (
              <div key={marca.codMarca} className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-gray-50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">{marca.marca}</p>
                  <p className="mt-0.5 text-xs text-gray-400">Código #{marca.codMarca}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" onClick={() => openEdit(marca)} className="rounded-lg p-2 text-gray-400 hover:bg-blue-50 hover:text-blue-600" title="Editar"><Edit2 size={15} /></button>
                  <button type="button" onClick={() => { onSelected(marca); onClose(); }} className="flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-fresh-grass hover:text-ink-black">
                    <Check size={14} /> Selecionar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-6">
          <div className="flex flex-col gap-2">
            <label htmlFor="dependency-marca-nome" className="text-sm font-medium text-gray-700">Nome da marca <span className="text-red-500">*</span></label>
            <input id="dependency-marca-nome" value={marcaNome} onChange={(event) => setMarcaNome(event.target.value)} required placeholder="Ex: Volvo" className={inputClass} autoFocus />
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
            <button type="button" onClick={() => setMode('list')} className="rounded-xl px-5 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100">Voltar</button>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm font-medium text-white hover:bg-carbon disabled:opacity-60">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Salvando...' : 'Salvar Marca'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}

export function CreateModeloModal({ onClose, onSelected }) {
  const [modelos, setModelos] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [isMarcaModalOpen, setIsMarcaModalOpen] = useState(false);
  const [form, setForm] = useState({ modelo: '', codMarca: '' });

  useEffect(() => {
    let active = true;
    Promise.all([modelosService.getModelos(), marcasService.getMarcas()])
      .then(([modelosData, marcasData]) => {
        if (active) {
          setModelos(modelosData || []);
          setMarcas(marcasData || []);
        }
      })
      .catch((error) => { if (active) notify(error.message || 'Não foi possível carregar modelos e marcas.', 'error'); })
      .finally(() => { if (active) setLoadingOptions(false); });
    return () => { active = false; };
  }, []);

  const marcasById = Object.fromEntries(marcas.map((marca) => [marca.codMarca, marca.marca]));
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase('pt-BR');
  const filteredModelos = modelos.filter((modelo) =>
    (modelo.modelo || '').toLocaleLowerCase('pt-BR').includes(normalizedSearch)
    || (marcasById[modelo.codMarca] || '').toLocaleLowerCase('pt-BR').includes(normalizedSearch),
  );

  const openCreate = () => {
    setEditingId(null);
    setForm({ modelo: '', codMarca: '' });
    setMode('create');
  };

  const openEdit = (modelo) => {
    setEditingId(modelo.codModelo);
    setForm({ modelo: modelo.modelo || '', codMarca: String(modelo.codMarca || '') });
    setMode('edit');
  };

  const submit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const payload = { modelo: form.modelo.trim(), codMarca: Number(form.codMarca) };
      if (mode === 'create') {
        const created = await modelosService.createModelo(localStorage.getItem('token'), payload);
        const newModelo = { ...payload, codModelo: Number(created?.codModelo) };
        setModelos((current) => [...current, newModelo].sort((a, b) => a.modelo.localeCompare(b.modelo, 'pt-BR')));
        onSelected(newModelo);
        notify('Modelo cadastrado e selecionado.', 'success');
        onClose();
      } else {
        await modelosService.updateModelo(editingId, payload);
        setModelos((current) => current.map((modelo) =>
          modelo.codModelo === editingId ? { ...modelo, ...payload } : modelo));
        notify('Modelo atualizado com sucesso.', 'success');
        setMode('list');
      }
    } catch (error) {
      console.error('Erro ao criar modelo dependente:', error);
      notify(error.message || 'Não foi possível cadastrar o modelo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black disabled:opacity-60';

  return (
    <ModalShell
      title={mode === 'list' ? 'Modelos Cadastrados' : mode === 'create' ? 'Novo Modelo' : 'Editar Modelo'}
      subtitle="Pesquise, cadastre ou selecione um modelo para o veículo."
      icon={CarFront}
      onClose={onClose}
      closeOnEscape={!isMarcaModalOpen}
    >
      {mode === 'list' ? (
        <div className="grid gap-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Pesquisar por modelo ou marca..." className={`${inputClass} pl-11`} autoFocus />
            </div>
            <button type="button" onClick={openCreate} className="flex items-center justify-center gap-2 rounded-xl bg-ink-black px-5 py-3 text-sm font-medium text-white hover:bg-carbon">
              <Plus size={16} /> Novo Modelo
            </button>
          </div>

          <div className="max-h-[48vh] divide-y divide-gray-100 overflow-y-auto rounded-2xl border border-gray-100">
            {loadingOptions ? (
              <div className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-gray-500"><Loader2 size={18} className="animate-spin" /> Carregando modelos...</div>
            ) : filteredModelos.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-gray-500">Nenhum modelo encontrado.</p>
            ) : filteredModelos.map((modelo) => (
              <div key={modelo.codModelo} className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-gray-50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">{modelo.modelo}</p>
                  <p className="mt-0.5 text-xs text-gray-400">{marcasById[modelo.codMarca] || `Marca #${modelo.codMarca}`}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" onClick={() => openEdit(modelo)} className="rounded-lg p-2 text-gray-400 hover:bg-blue-50 hover:text-blue-600" title="Editar"><Edit2 size={15} /></button>
                  <button type="button" onClick={() => { onSelected(modelo); onClose(); }} className="flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-fresh-grass hover:text-ink-black">
                    <Check size={14} /> Selecionar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-6">
          <div className="flex flex-col gap-2">
            <label htmlFor="dependency-modelo" className="text-sm font-medium text-gray-700">Nome do modelo <span className="text-red-500">*</span></label>
            <input id="dependency-modelo" value={form.modelo} onChange={(event) => setForm((current) => ({ ...current, modelo: event.target.value }))} required placeholder="Ex: FH 540" className={inputClass} autoFocus />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="dependency-marca" className="text-sm font-medium text-gray-700">Marca <span className="text-red-500">*</span></label>
            <div className="flex gap-2">
              <select id="dependency-marca" value={form.codMarca} onChange={(event) => setForm((current) => ({ ...current, codMarca: event.target.value }))} required disabled={loadingOptions} className={`${inputClass} flex-1`}>
                <option value="">{loadingOptions ? 'Carregando marcas...' : 'Selecione uma marca'}</option>
                {marcas.map((marca) => <option key={marca.codMarca} value={marca.codMarca}>{marca.marca}</option>)}
              </select>
              <button type="button" onClick={() => setIsMarcaModalOpen(true)} className="flex w-12 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-gray-100 text-gray-700 hover:bg-fresh-grass" title="Gerenciar marcas">
                <Plus size={18} />
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
            <button type="button" onClick={() => setMode('list')} className="rounded-xl px-5 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100">Voltar</button>
            <button type="submit" disabled={saving || loadingOptions} className="flex items-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm font-medium text-white hover:bg-carbon disabled:opacity-60">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Salvando...' : 'Salvar Modelo'}
            </button>
          </div>
        </form>
      )}

      {isMarcaModalOpen && (
        <MarcaManagerModal
          marcas={marcas}
          setMarcas={setMarcas}
          onClose={() => setIsMarcaModalOpen(false)}
          onSelected={(marca) => setForm((current) => ({ ...current, codMarca: String(marca.codMarca) }))}
        />
      )}
    </ModalShell>
  );
}

export function CreateTransportadorModal({ onClose, onCreated }) {
  const [cidades, setCidades] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyTransportador);

  useEffect(() => {
    let active = true;
    cidadesService.getCidades(localStorage.getItem('token'))
      .then((data) => { if (active) setCidades(data || []); })
      .catch((error) => { if (active) notify(error.message || 'Não foi possível carregar as cidades.', 'error'); })
      .finally(() => { if (active) setLoadingOptions(false); });
    return () => { active = false; };
  }, []);

  const change = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const payload = { ...form, codCidade: form.codCidade ? Number(form.codCidade) : 0 };
      const created = await transportadoresService.createTransportador(payload);
      const codTransp = Number(created?.codTransp);
      if (!codTransp) throw new Error('O transportador foi criado, mas a API não retornou o código.');
      onCreated({ ...payload, codTransp });
      notify('Transportador cadastrado e selecionado.', 'success');
      onClose();
    } catch (error) {
      console.error('Erro ao criar transportador dependente:', error);
      notify(error.message || 'Não foi possível cadastrar o transportador.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm focus:border-black focus:bg-white focus:outline-none focus:ring-1 focus:ring-black disabled:opacity-60';
  const labelClass = 'text-sm font-medium text-gray-700';

  return (
    <ModalShell title="Novo Transportador" subtitle="Cadastre o transportador sem perder os dados do veículo." icon={Building2} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-7">
        <section className="grid gap-4 md:grid-cols-2">
          <h3 className="border-b border-gray-100 pb-3 text-xs font-semibold uppercase tracking-wider text-gray-500 md:col-span-2">Dados principais</h3>
          <div className="flex flex-col gap-2 md:col-span-2">
            <label className={labelClass}>Transportador <span className="text-red-500">*</span></label>
            <input name="transportador" value={form.transportador} onChange={change} required placeholder="Razão social ou nome" className={inputClass} autoFocus />
          </div>
          <div className="flex flex-col gap-2 md:col-span-2">
            <label className={labelClass}>Nome fantasia / apelido <span className="text-red-500">*</span></label>
            <input name="apelido_NomeFantasia" value={form.apelido_NomeFantasia} onChange={change} required placeholder="Nome usado no sistema" className={inputClass} />
          </div>
          <div className="flex flex-col gap-2">
            <label className={labelClass}>Tipo de pessoa <span className="text-red-500">*</span></label>
            <select name="tipoPessoa" value={form.tipoPessoa} onChange={change} required className={inputClass}>
              <option value="">Selecione</option><option value="F">Física</option><option value="J">Jurídica</option>
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <label className={labelClass}>CPF / CNPJ</label>
            <input name="cpf_cnpjTransp" value={form.cpf_cnpjTransp} onChange={change} placeholder="Documento" className={inputClass} />
          </div>
          <div className="flex flex-col gap-2">
            <label className={labelClass}>Inscrição estadual</label>
            <input name="inscEstTransp" value={form.inscEstTransp} onChange={change} className={inputClass} />
          </div>
          <label className="mt-7 flex items-center gap-2 text-sm font-medium text-gray-700">
            <input type="checkbox" name="ativo" checked={form.ativo} onChange={change} className="h-4 w-4 rounded border-gray-300" /> Transportador ativo
          </label>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <h3 className="border-b border-gray-100 pb-3 text-xs font-semibold uppercase tracking-wider text-gray-500 md:col-span-2">Contato</h3>
          <div className="flex flex-col gap-2"><label className={labelClass}>E-mail</label><input type="email" name="email" value={form.email} onChange={change} className={inputClass} /></div>
          <div className="flex flex-col gap-2"><label className={labelClass}>Telefone</label><input name="fone" value={form.fone} onChange={change} className={inputClass} /></div>
          <div className="flex flex-col gap-2 md:col-span-2"><label className={labelClass}>Site</label><input name="site" value={form.site} onChange={change} placeholder="https://" className={inputClass} /></div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <h3 className="border-b border-gray-100 pb-3 text-xs font-semibold uppercase tracking-wider text-gray-500 md:col-span-3">Endereço</h3>
          <div className="flex flex-col gap-2 md:col-span-2"><label className={labelClass}>Logradouro</label><input name="ender" value={form.ender} onChange={change} className={inputClass} /></div>
          <div className="flex flex-col gap-2"><label className={labelClass}>Número</label><input name="numero" value={form.numero} onChange={change} className={inputClass} /></div>
          <div className="flex flex-col gap-2"><label className={labelClass}>Complemento</label><input name="complemento" value={form.complemento} onChange={change} className={inputClass} /></div>
          <div className="flex flex-col gap-2"><label className={labelClass}>Bairro</label><input name="bairro" value={form.bairro} onChange={change} className={inputClass} /></div>
          <div className="flex flex-col gap-2"><label className={labelClass}>CEP</label><input name="cep" value={form.cep} onChange={change} maxLength="9" className={inputClass} /></div>
          <div className="flex flex-col gap-2 md:col-span-3">
            <label className={labelClass}>Cidade</label>
            <select name="codCidade" value={form.codCidade} onChange={change} disabled={loadingOptions} className={inputClass}>
              <option value="">{loadingOptions ? 'Carregando cidades...' : 'Não informada'}</option>
              {cidades.map((cidade) => <option key={cidade.codCidade} value={cidade.codCidade}>{cidade.cidade}{cidade.estado?.uf ? ` - ${cidade.estado.uf}` : ''}</option>)}
            </select>
          </div>
        </section>

        <div className="sticky bottom-0 flex justify-end gap-3 border-t border-gray-100 bg-white pt-5">
          <button type="button" onClick={onClose} className="rounded-xl px-5 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100">Cancelar</button>
          <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-full bg-ink-black px-6 py-2.5 text-sm font-medium text-white hover:bg-carbon disabled:opacity-60">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? 'Salvando...' : 'Salvar Transportador'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
