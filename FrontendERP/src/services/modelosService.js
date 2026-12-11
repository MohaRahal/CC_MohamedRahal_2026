const API_BASE_URL = import.meta.env.VITE_API_URL;

const requestOptions = (method = 'GET', data, token = localStorage.getItem('token')) => ({
    method,
    headers: {
        Authorization: token ? `Bearer ${token}` : '',
        ...(data ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
});

const ensureOk = async (response, fallback) => {
    if (!response.ok) {
        const message = await response.text();
        if (response.status === 401) {
            throw new Error('Sua sessão expirou. Entre novamente para continuar.');
        }
        if (response.status === 409 || /foreign key|constraint fails|parent row/i.test(message)) {
            throw new Error('Este modelo está sendo usado em veículos e não pode ser excluído.');
        }
        throw new Error(message?.replace(/^"|"$/g, '') || fallback);
    }
    if (response.status === 204) return null;
    return response.json().catch(() => null);
};

export const modelosService = {
    async getModelos(token) {
        return ensureOk(
            await fetch(`${API_BASE_URL}/api/Modelos`, requestOptions('GET', null, token)),
            'Erro ao buscar modelos.'
        );
    },

    async getModeloById(id) {
        return ensureOk(
            await fetch(`${API_BASE_URL}/api/Modelos/${id}`, requestOptions()),
            'Erro ao buscar modelo.'
        );
    },

    async createModelo(tokenOrData, maybeData) {
        const data = maybeData || tokenOrData;
        const token = maybeData ? tokenOrData : localStorage.getItem('token');
        return ensureOk(
            await fetch(`${API_BASE_URL}/api/Modelos`, requestOptions('POST', data, token)),
            'Erro ao criar modelo.'
        );
    },

    async updateModelo(id, data) {
        return ensureOk(
            await fetch(`${API_BASE_URL}/api/Modelos/${id}`, requestOptions('PATCH', data)),
            'Erro ao atualizar modelo.'
        );
    },

    async deleteModelo(id) {
        await ensureOk(
            await fetch(`${API_BASE_URL}/api/Modelos/${id}`, requestOptions('DELETE')),
            'Erro ao excluir modelo.'
        );
        return true;
    },
};
