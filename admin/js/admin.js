window.usuarioPermissoes = {};
window.isAdminSistema = false;
window.ajusteEstoqueAutoAbrirAlmoxId = null;
let confirmFocusTimers = [];
let alertTimeout = null;

// Formatação visual padrão de 6 algarismos para códigos de Almoxarifados e Produtos
window.fmtCod = function(codigo) {
    if (codigo === null || codigo === undefined || codigo === '') return '-';
    const str = String(codigo).trim();
    return /^\d+$/.test(str) ? str.padStart(6, '0') : str;
};

window.temPermissao = function(modulo, acao = 'view') {
    if (window.isAdminSistema) return true;
    if (!modulo || modulo === 'dashboard') return true;

    if (modulo === 'configuracoes') {
        const modsCfg = ['cfg_conta', 'cfg_regras', 'cfg_buckets', 'cfg_cargos', 'cfg_auditoria', 'cfg_backup', 'cfg_sobre'];
        return modsCfg.some(m => {
            const p = window.usuarioPermissoes[m];
            return p && Object.values(p).some(v => v === true);
        });
    }

    return Boolean(window.usuarioPermissoes?.[modulo]?.[acao]);
};

async function carregarPermissoesUsuario(userId) {
    try {
        const { data } = await window.db
            .from('usuarios')
            .select('permissoes, cargos(nome, permissoes)')
            .eq('id', userId)
            .single();

        const cargoNome = (data?.cargos?.nome || '').toUpperCase();
        window.isAdminSistema = cargoNome === 'ADMINISTRADOR';

        const permsCargo = (data?.cargos?.permissoes && typeof data.cargos.permissoes === 'object') ? data.cargos.permissoes : {};
        const permsUser = (data?.permissoes && typeof data.permissoes === 'object') ? data.permissoes : {};

        const combinadas = { ...permsCargo };
        for (const [mod, acoes] of Object.entries(permsUser)) {
            combinadas[mod] = { ...(permsCargo[mod] || {}), ...(acoes || {}) };
        }

        window.usuarioPermissoes = combinadas;
    } catch (err) {
        console.error('Erro ao carregar permissões do usuário:', err);
        window.usuarioPermissoes = {};
        window.isAdminSistema = false;
    }
}

function aplicarPermissoesMenu() {
    if (window.isAdminSistema) return;

    const itensMenu = document.querySelectorAll('.top-header [onclick*="navegarPara("]');
    itensMenu.forEach(el => {
        const attr = el.getAttribute('onclick') || '';
        const match = attr.match(/navegarPara\(\s*['"]([^'"]+)['"]\s*\)/);
        if (!match) return;

        const rota = match[1];
        if (!window.temPermissao(rota, 'view')) {
            el.style.display = 'none';
        }
    });

    // Oculta menus dropdown que ficaram sem nenhuma opção visível
    document.querySelectorAll('.top-header .has-dropdown').forEach(drop => {
        const menu = drop.querySelector('.dropdown-menu');
        if (!menu) return;
        const opcoes = Array.from(menu.querySelectorAll('[onclick*="navegarPara("]'));
        if (opcoes.length > 0 && opcoes.every(op => op.style.display === 'none')) {
            drop.style.display = 'none';
        }
    });
}

// ================= LOADER DINÂMICO GLOBAL CNX (SUBSTITUI TODOS OS loader-2) =================
(function setupCnxLoaderGlobal() {
    if (!document.getElementById('style-cnx-loader-global')) {
        const style = document.createElement('style');
        style.id = 'style-cnx-loader-global';
        style.textContent = `

            /* Controles Retráteis da Janela (Minimizar / Maximizar / Fechar) */
            body.dark-mode .window-controls {
                background-color: #1e293b !important;
                border: 1px solid #334155 !important;
                box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45) !important;
            }
            body.dark-mode .window-controls .w-btn {
                background-color: #0f172a !important;
                color: #cbd5e1 !important;
                border: 1px solid #334155 !important;
            }
            body.dark-mode .window-controls .w-btn:hover {
                background-color: #334155 !important;
                color: #ffffff !important;
            }
            body.dark-mode .window-controls .w-btn.close {
                background-color: rgba(239, 68, 68, 0.16) !important;
                color: #f87171 !important;
                border-color: rgba(239, 68, 68, 0.35) !important;
            }
            body.dark-mode .window-controls .w-btn.close:hover {
                background-color: #dc2626 !important;
                color: #ffffff !important;
            }

            /* Menu Lateral Retrátil (Telas Abertas) */
            body.dark-mode #sidebar-panel .sidebar-header {
                color: #f8fafc !important;
                border-bottom-color: #334155 !important;
            }
            body.dark-mode #sidebar-panel .sidebar-category {
                color: #94a3b8 !important;
            }
            body.dark-mode #sidebar-panel .sidebar-item {
                background-color: transparent !important;
                border-color: #1e293b !important;
            }
            body.dark-mode #sidebar-panel .sidebar-item .item-info:hover,
            body.dark-mode #sidebar-panel .sidebar-item .item-info:focus,
            body.dark-mode #sidebar-panel .sidebar-item .item-info:focus-visible {
                background-color: #1e293b !important;
                color: var(--cnx-orange) !important;
            }
            body.dark-mode #sidebar-panel .btn-close-sidebar {
                color: #94a3b8 !important;
            }
            body.dark-mode #sidebar-panel .btn-close-sidebar:hover {
                background-color: rgba(239, 68, 68, 0.18) !important;
                color: #f87171 !important;
            }

            /* Divisores e Foco por Teclado nos Dropdowns */
            body.dark-mode .dropdown-menu .divider {
                background-color: #1e293b !important;
                border-color: #1e293b !important;
            }
            body.dark-mode .dropdown-menu a:focus,
            body.dark-mode .dropdown-menu a:focus-visible {
                background-color: #1e293b !important;
                color: var(--cnx-orange) !important;
            }
                
            /* Ícone nativo de calendário nos inputs type="date" */
            body.dark-mode input[type="date"]::-webkit-calendar-picker-indicator {
                filter: invert(0.85);
                cursor: pointer;
            }

            /* Cards, Painéis e Blocos Brancos/Claros dentro dos Módulos (Relatórios e Configurações) */
            body.dark-mode .modulo-container div[style*="background: white"],
            body.dark-mode .modulo-container div[style*="background:white"] {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .modulo-container div[style*="background: #f8fafc"],
            body.dark-mode .modulo-container div[style*="background:#f8fafc"] {
                background-color: #162033 !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .modulo-container div[style*="background: #fff7ed"],
            body.dark-mode .modulo-container div[style*="background:#fff7ed"] {
                background-color: rgba(242, 101, 34, 0.14) !important;
                border-color: rgba(242, 101, 34, 0.35) !important;
                color: #fdba74 !important;
            }

            /* Contraste de Textos Escuros (Azul CNX e Cinza Escuro) dentro dos Módulos */
            body.dark-mode .modulo-container span[style*="cnx-blue"],
            body.dark-mode .modulo-container strong[style*="cnx-blue"],
            body.dark-mode .modulo-container div[style*="color: var(--cnx-blue)"],
            body.dark-mode .modulo-container label[style*="cnx-blue"] {
                color: #93c5fd !important;
            }
            body.dark-mode .modulo-container label[style*="#334155"],
            body.dark-mode .modulo-container div[style*="color: #334155"],
            body.dark-mode .modulo-container .aud-celula-resumo {
                color: #e2e8f0 !important;
            }
            body.dark-mode .modulo-container .aud-celula-resumo span {
                color: #94a3b8 !important;
            }

            /* Filtro de Intervalo de Datas (ATÉ) */
            body.dark-mode .filter-input-wrapper,
            body.dark-mode #wrapper-periodo,
            body.dark-mode #aud-wrapper-data {
                background-color: #0f172a !important;
            }

            /* Relatórios: Botões de Agrupamento e Checkboxes de Colunas */
            body.dark-mode button[class*="btn-agrupamento-"]:not(.active) {
                background-color: #0f172a !important;
                color: #cbd5e1 !important;
                border-color: #334155 !important;
            }
            body.dark-mode .modulo-container label:has(input[class*="chk-col-"]) {
                background-color: #0f172a !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }

            /* Configurações: Barra de Abas e Sub-abas */
            body.dark-mode #modulo-configuracoes > div:has(.cfg-tab-btn) {
                border-bottom-color: #334155 !important;
            }
            body.dark-mode .cfg-tab-btn {
                color: #94a3b8 !important;
            }
            body.dark-mode .cfg-tab-btn.active {
                color: #ffffff !important;
            }
            body.dark-mode .cfg-bkp-subtab-btn:not(.active) {
                background-color: #1e293b !important;
                color: #cbd5e1 !important;
                border-color: #334155 !important;
            }
            body.dark-mode #cfg-tab-backup > div:first-child {
                border-bottom-color: #334155 !important;
            }

            /* Configurações: Botões Secundários, Perigo e Ações */
            body.dark-mode #btn-cfg-upload-avatar,
            body.dark-mode #btn-cfg-copiar-link,
            body.dark-mode .btn-exp-tabela {
                background-color: #0f172a !important;
                color: #93c5fd !important;
                border-color: #334155 !important;
            }
            body.dark-mode .btn-imp-tabela {
                background-color: rgba(242, 101, 34, 0.16) !important;
                color: #fdba74 !important;
                border-color: rgba(242, 101, 34, 0.45) !important;
            }
            body.dark-mode #btn-cfg-bkp-simular-json {
                background-color: rgba(14, 165, 233, 0.16) !important;
                color: #7dd3fc !important;
                border-color: rgba(56, 189, 248, 0.4) !important;
            }
            body.dark-mode #btn-cfg-bkp-restaurar-json,
            body.dark-mode #btn-cfg-limpar-buckets,
            body.dark-mode #btn-cfg-excluir-cargo {
                background-color: rgba(239, 68, 68, 0.16) !important;
                color: #fca5a5 !important;
                border-color: rgba(239, 68, 68, 0.4) !important;
            }

            /* Configurações: Aba Cargos (Lista e Matriz de Permissões) */
            body.dark-mode #cfg-lista-cargos .btn-sel-cargo {
                background-color: #0f172a !important;
                color: #e2e8f0 !important;
                border-bottom-color: #1e293b !important;
            }
            body.dark-mode #cfg-lista-cargos .btn-sel-cargo[style*="#fff7ed"] {
                background-color: rgba(242, 101, 34, 0.16) !important;
                color: var(--cnx-orange) !important;
            }
            body.dark-mode #cfg-cargo-perms-body tr[style*="#f1f5f9"] {
                background-color: #1e293b !important;
            }
            body.dark-mode #cfg-cargo-perms-body td[style*="cnx-blue"] {
                color: #93c5fd !important;
            }
            body.dark-mode #cfg-cargo-perms-body td[style*="#f8fafc"] {
                background-color: #162033 !important;
            }
            body.dark-mode #cfg-cargo-perms-body label[style*="#f8fafc"] {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }

            /* Configurações: Aba Sobre (Trilha das Barras de Uso e Avatar) */
            body.dark-mode #cfg-avatar-preview,
            body.dark-mode #cfg-tab-sobre div[style*="background: #e2e8f0"] {
                background-color: #0f172a !important;
                border-color: #334155 !important;
            }

            /* Corrige autofill do navegador (Chrome/Edge) no modo escuro */
            body.dark-mode input:-webkit-autofill,
            body.dark-mode input:-webkit-autofill:hover,
            body.dark-mode input:-webkit-autofill:focus,
            body.dark-mode textarea:-webkit-autofill,
            body.dark-mode select:-webkit-autofill {
                -webkit-box-shadow: 0 0 0 1000px #0f172a inset !important;
                -webkit-text-fill-color: #f1f5f9 !important;
                caret-color: #f1f5f9 !important;
                transition: background-color 5000s ease-in-out 0s;
            }

            /* Botão Habilitar Alteração de Senha (Minha Conta) */
            body.dark-mode #btn-cfg-habilitar-senha {
                background-color: #0f172a !important;
                color: #93c5fd !important;
                border-color: #334155 !important;
            }
            body.dark-mode #btn-cfg-habilitar-senha:hover {
                border-color: var(--cnx-orange) !important;
                color: #ffffff !important;
            }
            /* Catálogo de Atalhos: Rodapé e Teclas no Modo Escuro */
            body.dark-mode #cnx-modal-atalhos .cnx-atalhos-box > div:last-child {
                background-color: #1e293b !important;
                border-top-color: #334155 !important;
                color: #94a3b8 !important;
            }
            body.dark-mode #cnx-modal-atalhos .cnx-atalhos-box > div:last-child strong {
                color: #f8fafc !important;
            }
            body.dark-mode .cnx-kbd-mod {
                background-color: #1e3a5f !important;
                color: #e0f2fe !important;
                border-color: #38bdf8 !important;
                box-shadow: 0 2px 0 #0c1f38 !important;
            }
            body.dark-mode .cnx-kbd-key {
                background-color: rgba(242, 101, 34, 0.16) !important;
                color: #fdba74 !important;
                border-color: rgba(242, 101, 34, 0.45) !important;
                box-shadow: 0 2px 0 rgba(0, 0, 0, 0.45) !important;
            }
            body.dark-mode .cnx-kbd-action {
                background-color: #1e293b !important;
                color: #cbd5e1 !important;
                border-color: #475569 !important;
                box-shadow: 0 2px 0 #0f172a !important;
            }

            .cnx-loader-dinamico {
                position: relative;
                width: 38px;
                height: 38px;
                display: flex;
                align-items: center;
                justify-content: center;
                margin: 0 auto;
                flex-shrink: 0;
            }
            .cnx-loader-dinamico .ring-ext {
                position: absolute;
                inset: 0;
                border-radius: 50%;
                border: 3px solid transparent;
                border-top-color: var(--cnx-blue);
                border-right-color: var(--cnx-blue);
                animation: cnxSpinCW 0.9s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
            }
            .cnx-loader-dinamico .ring-int {
                position: absolute;
                inset: 6px;
                border-radius: 50%;
                border: 3px solid transparent;
                border-bottom-color: var(--cnx-orange);
                border-left-color: var(--cnx-orange);
                animation: cnxSpinCCW 0.75s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
            }
            .cnx-loader-dinamico .core-dot {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: var(--cnx-orange);
                animation: cnxPulseCore 1.1s ease-in-out infinite;
            }
            /* Versão compacta para botões e textos inline */
            .cnx-loader-dinamico.sm {
                width: 16px;
                height: 16px;
                display: inline-flex;
                margin: 0;
                vertical-align: middle;
            }
            .cnx-loader-dinamico.sm .ring-ext {
                border-width: 2px;
                border-top-color: currentColor;
                border-right-color: currentColor;
            }
            .cnx-loader-dinamico.sm .ring-int {
                inset: 3px;
                border-width: 2px;
            }
            .cnx-loader-dinamico.sm .core-dot {
                width: 3px;
                height: 3px;
            }
            /* Versão grande para modais e histórico */
            .cnx-loader-dinamico.lg {
                width: 48px;
                height: 48px;
            }
            .cnx-loader-dinamico.lg .ring-ext {
                border-width: 3.5px;
            }
            .cnx-loader-dinamico.lg .ring-int {
                inset: 8px;
                border-width: 3.5px;
            }
            .cnx-loader-dinamico.lg .core-dot {
                width: 9px;
                height: 9px;
            }
            @keyframes cnxSpinCW {
                to { transform: rotate(360deg); }
            }
            @keyframes cnxSpinCCW {
                to { transform: rotate(-360deg); }
            }
            @keyframes cnxPulseCore {
                0%, 100% { transform: scale(0.75); opacity: 0.55; }
                50% { transform: scale(1.25); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    function substituirLoadersLucide() {
        document.querySelectorAll('i[data-lucide="loader-2"]').forEach(el => {
            const emBotao = Boolean(el.closest('button'));
            const widthInline = parseInt(el.style.width || '0', 10);

            let sizeClass = '';
            if (emBotao || (widthInline > 0 && widthInline <= 20)) {
                sizeClass = 'sm';
            } else if (widthInline >= 40) {
                sizeClass = 'lg';
            }

            // Garante centralização da célula quando o loader está em uma tabela
            const tdPai = !emBotao ? el.closest('td') : null;
            if (tdPai) {
                tdPai.style.setProperty('text-align', 'center', 'important');
            }

            const wrapper = document.createElement('span');
            wrapper.className = `cnx-loader-dinamico ${sizeClass}`.trim();
            wrapper.setAttribute('aria-hidden', 'true');
            wrapper.innerHTML = `
                <span class="ring-ext"></span>
                <span class="ring-int"></span>
                <span class="core-dot"></span>
            `;
            el.replaceWith(wrapper);
        });
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function' && !window.lucide._cnxLoaderWrapped) {
        const originalCreateIcons = window.lucide.createIcons.bind(window.lucide);
        window.lucide.createIcons = function(...args) {
            substituirLoadersLucide();
            return originalCreateIcons(...args);
        };
        window.lucide._cnxLoaderWrapped = true;
    }

    // Utilitário opcional caso queira injetar diretamente no futuro
    window.getCnxLoader = function(tamanho = '') {
        return `<span class="cnx-loader-dinamico ${tamanho}" aria-hidden="true"><span class="ring-ext"></span><span class="ring-int"></span><span class="core-dot"></span></span>`;
    };
})();

document.addEventListener('DOMContentLoaded', async () => {
    lucide.createIcons();
    try {
        const { data: { session }, error } = await window.db.auth.getSession();
        if (error || !session) { window.location.replace('../index.html'); return; }
        await carregarPermissoesUsuario(session.user.id);
        aplicarPermissoesMenu();
        carregarPerfilRodape(session.user.id);
        await carregarFiltroAlmoxarifados(session.user.id);
        iniciarMonitorSessao(session.user.id);
        navegarPara('dashboard');
    } catch (err) {
        console.error('Erro na inicialização do painel:', err);
        window.location.replace('../index.html');
    }
});

function toggleDropdown(id, focarPrimeiro = false) {
    document.querySelectorAll('.dropdown-menu').forEach(el => { if (el.id !== id) el.classList.remove('show'); });
    const menu = document.getElementById(id);
    if (menu) {
        menu.classList.toggle('show');
        if (menu.classList.contains('show') && menu.closest('.top-header')) {
            menu.style.left = '';
            menu.style.right = '';
            const rect = menu.getBoundingClientRect();
            if (rect.right > window.innerWidth - 10) {
                menu.style.left = 'auto';
                menu.style.right = '0';
            }
            if (focarPrimeiro) {
                const primeiroItem = Array.from(menu.querySelectorAll('a')).find(
                    a => window.getComputedStyle(a).display !== 'none'
                );
                if (primeiroItem) setTimeout(() => primeiroItem.focus(), 20);
            }
        }
    }
}

document.addEventListener('click', (e) => {
    if (!e.target.closest('.has-dropdown')) document.querySelectorAll('.dropdown-menu').forEach(el => el.classList.remove('show'));
});

async function carregarPerfilRodape(userId) {
    try {
        const { data: userInfo } = await window.db.from('usuarios').select('nome_completo, avatar_url, cargos(nome)').eq('id', userId).single();
        if (userInfo) {
            document.getElementById('layout-nome-usuario').innerText = userInfo.nome_completo;
            document.getElementById('layout-cargo-usuario').innerText = userInfo.cargos?.nome || 'Membro';
            if (userInfo.avatar_url) document.getElementById('layout-avatar').innerHTML = `<img src="${userInfo.avatar_url}" alt="Avatar">`;
        }
    } catch (err) {}
}

window.almoxarifadosSelecionados = [];

async function carregarFiltroAlmoxarifados(userId) {
    const btnFiltro = document.getElementById('btn-filtro-almox');
    const lblFiltro = document.getElementById('label-filtro-almox');
    const listaEl = document.getElementById('lista-almoxarifados');
    const chkTodos = document.getElementById('chk-todos-almox');

    try {
        const [resUser, resVincs, resAlmox] = await Promise.all([
            window.db.from('usuarios').select('acesso_todos_almoxarifados, cargos(nome)').eq('id', userId).maybeSingle(),
            window.db.from('usuario_almoxarifados').select('almoxarifado_id').eq('usuario_id', userId),
            window.db.from('almoxarifados').select('id, codigo, descricao').eq('status', 'ATIVO')
        ]);

        if (resAlmox.error) throw resAlmox.error;

        const cargoNome = resUser.data?.cargos?.nome?.toUpperCase() || '';
        const acessoTodos = cargoNome === 'ADMINISTRADOR' || !!resUser.data?.acesso_todos_almoxarifados;
        const idsVinculados = (resVincs.data || []).map(v => String(v.almoxarifado_id));
        const todosAtivos = (resAlmox.data || []).sort((a, b) =>
            (a.descricao || '').localeCompare(b.descricao || '', 'pt-BR', { sensitivity: 'base' })
        );

        const almoxPermitidos = acessoTodos
            ? todosAtivos
            : todosAtivos.filter(a => idsVinculados.includes(String(a.id)));

        // Caso 0: Nenhum almoxarifado vinculado
        if (almoxPermitidos.length === 0) {
            lblFiltro.innerText = 'Nenhum almoxarifado vinculado';
            window.almoxarifadosSelecionados = [];
            if (btnFiltro) {
                btnFiltro.onclick = null;
                btnFiltro.style.cursor = 'default';
            }
            listaEl.innerHTML = '';
            return;
        }

        // Caso 1: Apenas 1 almoxarifado vinculado -> exibe direto no rodapé sem dropdown
        if (almoxPermitidos.length === 1) {
            const unico = almoxPermitidos[0];
            lblFiltro.innerText = `${window.fmtCod(unico.codigo)} - ${unico.descricao}`;
            window.almoxarifadosSelecionados = [unico.id];
            if (btnFiltro) {
                btnFiltro.onclick = null;
                btnFiltro.style.cursor = 'default';
            }
            listaEl.innerHTML = `<input type="checkbox" class="chk-almox-item" value="${unico.id}" checked style="display:none;">`;
            return;
        }

        // Caso 2: Mais de 1 almoxarifado vinculado -> exibe lista rolável com checkboxes
        if (btnFiltro) {
            btnFiltro.onclick = () => toggleDropdown('menu-filtro-almox');
            btnFiltro.style.cursor = 'pointer';
        }

        listaEl.innerHTML = almoxPermitidos.map(almox => `
            <label style="position: static; display: flex; align-items: center; gap: 8px; padding: 6px 8px; min-height: 28px; border-radius: 4px; margin: 0; cursor: pointer; font-size: 0.75rem; color: #334155; box-sizing: border-box; width: 100%;" onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background='transparent'">
                <input type="checkbox" class="chk-almox-item" value="${almox.id}" checked onchange="atualizarLabelFiltro()" style="cursor: pointer; flex-shrink: 0; margin: 0;">
                <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; text-align: left;" title="${window.fmtCod(almox.codigo)} - ${almox.descricao}">${window.fmtCod(almox.codigo)} - ${almox.descricao}</span>
            </label>
        `).join('');

        if (chkTodos) chkTodos.checked = true;
        atualizarLabelFiltro();
    } catch (err) {
        console.error('Erro ao carregar filtro de almoxarifados:', err);
        if (lblFiltro) lblFiltro.innerText = 'Erro ao carregar';
    }
}

function toggleTodosAlmoxarifados(checkbox) {
    const isChecked = checkbox.checked;
    document.querySelectorAll('.chk-almox-item').forEach(item => {
        item.checked = isChecked;
    });
    atualizarLabelFiltro();
}

function atualizarLabelFiltro() {
    const itens = Array.from(document.querySelectorAll('.chk-almox-item'));
    const marcados = itens.filter(i => i.checked);
    const chkTodos = document.getElementById('chk-todos-almox');
    const lblFiltro = document.getElementById('label-filtro-almox');

    window.almoxarifadosSelecionados = marcados.map(i => i.value);

    if (chkTodos) {
        chkTodos.checked = itens.length > 0 && marcados.length === itens.length;
    }

    if (marcados.length === 0) {
        lblFiltro.innerText = 'Nenhum selecionado';
    } else if (marcados.length === itens.length) {
        lblFiltro.innerText = 'Todos os Almoxarifados';
    } else if (marcados.length === 1) {
        const texto = marcados[0].parentElement?.querySelector('span')?.innerText;
        lblFiltro.innerText = texto || '1 almoxarifado';
    } else {
        lblFiltro.innerText = `${marcados.length} almoxarifado(s)`;
    }

    document.dispatchEvent(new CustomEvent('filtroAlmoxarifadosAlterado', {
        detail: { selecionados: window.almoxarifadosSelecionados }
    }));
}

// ================= PAINEL DE PENDÊNCIAS NA TELA INICIAL =================
async function carregarPainelPendenciasHome(exibirLoading = false) {
    const welcome = document.getElementById('dashboard-welcome');
    if (!welcome || !window.db) return;

    const podeAjusteMac = window.temPermissao('ajuste_estoque', 'view');
    const podeRequisicoes = window.temPermissao('requisicoes', 'view');
    const podeEmprestimos = window.temPermissao('emprestimos', 'view');

    if (!podeAjusteMac && !podeRequisicoes && !podeEmprestimos) {
        document.getElementById('painel-pendencias-home')?.classList.remove('visivel');
        return;
    }

    // Injeta regras de layout: ancorado entre cabeçalho e rodapé, compacto para exibir 3 + 3 itens sem scroll externo
    if (!document.getElementById('style-painel-pendencias-opt')) {
        const style = document.createElement('style');
        style.id = 'style-painel-pendencias-opt';
        style.textContent = `
            #painel-pendencias-home {
                position: absolute !important;
                top: 14px !important;
                left: 20px !important;
                bottom: auto !important;
                transform: none !important;
                height: auto !important;
                max-height: min(520px, calc(100% - 28px)) !important;
                transition: width 0.25s ease;
            }
            #painel-pendencias-home.visivel {
                display: flex !important;
                flex-direction: column;
            }
            #painel-pendencias-home.multi-col {
                width: 630px !important;
                max-width: calc(100% - 40px) !important;
            }
            #painel-pendencias-home .painel-pend-topo {
                flex-shrink: 0;
                padding: 9px 12px !important;
            }
            #painel-pendencias-grid {
                display: flex;
                gap: 12px;
                align-items: flex-start;
                width: 100%;
                padding: 10px 12px !important;
                flex: 0 1 auto;
                min-height: 0;
                overflow-y: auto;
                box-sizing: border-box;
            }
            .painel-pend-col {
                flex: 1;
                min-width: 0;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            #painel-pendencias-home .painel-pend-secao {
                padding: 0 !important;
                margin: 0 !important;
                border: none !important;
            }
            #painel-pendencias-home .painel-pend-sub {
                font-size: 0.72rem !important;
                margin-bottom: 6px !important;
            }
            #painel-pendencias-home .painel-pend-lista {
                max-height: 152px !important;
                display: flex;
                flex-direction: column;
                gap: 6px;
                overflow-y: auto;
                padding-right: 2px;
            }
            #painel-pendencias-home .painel-pend-item {
                padding: 6px 9px !important;
                margin: 0 !important;
            }
            #painel-pendencias-home .painel-pend-item-topo {
                font-size: 0.74rem !important;
                line-height: 1.25 !important;
            }
            #painel-pendencias-home .painel-pend-item-sub {
                font-size: 0.67rem !important;
                margin-top: 2px !important;
                line-height: 1.2 !important;
            }
            .painel-pend-badge.vermelho {
                background: #fee2e2;
                color: #b91c1c;
            }
            .painel-pend-loading {
                width: 100%;
                min-height: 160px;
                padding: 24px 12px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 12px;
                color: #64748b;
                font-size: 0.78rem;
                font-weight: 700;
                box-sizing: border-box;
            }
            /* Loader Dinâmico CNX */
            .cnx-loader-dinamico {
                position: relative;
                width: 42px;
                height: 42px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .cnx-loader-dinamico .ring-ext {
                position: absolute;
                inset: 0;
                border-radius: 50%;
                border: 3px solid transparent;
                border-top-color: var(--cnx-blue);
                border-right-color: var(--cnx-blue);
                animation: cnxSpinCW 0.9s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
            }
            .cnx-loader-dinamico .ring-int {
                position: absolute;
                inset: 7px;
                border-radius: 50%;
                border: 3px solid transparent;
                border-bottom-color: var(--cnx-orange);
                border-left-color: var(--cnx-orange);
                animation: cnxSpinCCW 0.75s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
            }
            .cnx-loader-dinamico .core-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: var(--cnx-orange);
                animation: cnxPulseCore 1.1s ease-in-out infinite;
            }
            @keyframes cnxSpinCW {
                to { transform: rotate(360deg); }
            }
            @keyframes cnxSpinCCW {
                to { transform: rotate(-360deg); }
            }
            @keyframes cnxPulseCore {
                0%, 100% { transform: scale(0.75); opacity: 0.55; }
                50% { transform: scale(1.25); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    let painel = document.getElementById('painel-pendencias-home');
    if (!painel) {
        welcome.insertAdjacentHTML('beforeend', `
            <aside id="painel-pendencias-home" class="painel-pendencias-esq" aria-label="Pendências Operacionais">
                <div class="painel-pend-topo">
                    <div class="painel-pend-titulo">
                        <i data-lucide="bell-ring"></i>
                        <span>Pendências Operacionais</span>
                    </div>
                    <button type="button" id="btn-refresh-pendencias-home" class="painel-pend-refresh" title="Atualizar pendências">
                        <i data-lucide="refresh-cw" class="refresh-icon"></i>
                    </button>
                </div>
                <div id="painel-pendencias-grid"></div>
            </aside>
        `);
        painel = document.getElementById('painel-pendencias-home');

        painel.querySelector('#btn-refresh-pendencias-home')?.addEventListener('click', (e) => {
            e.stopPropagation();
            carregarPainelPendenciasHome(true);
        });

        painel.addEventListener('click', (e) => {
            const card = e.target.closest('[data-abrir-modulo]');
            if (!card) return;
            const mod = card.dataset.abrirModulo;

            if (mod === 'ajuste_estoque') {
                window.ajusteEstoqueAutoAbrir = {
                    origemId: card.dataset.origemId || '',
                    destinoId: card.dataset.destinoId || '',
                    pairKey: card.dataset.pairKey || '',
                    abrirAbaMacs: true
                };
            }

            painel.classList.remove('visivel');
            navegarPara(mod);
        });
    }

    const gridEl = painel.querySelector('#painel-pendencias-grid');
    const btnRefresh = painel.querySelector('#btn-refresh-pendencias-home');
    const iconRefresh = btnRefresh?.querySelector('.refresh-icon');

    // Só exibe o loader em atualização explícita (botão refresh ou filtro com painel já aberto)
    if (exibirLoading && idAtual === 'dashboard') {
        painel.classList.add('visivel');
        if (btnRefresh) btnRefresh.disabled = true;
        if (iconRefresh) iconRefresh.classList.add('lucide-spin');
        gridEl.innerHTML = `
            <div class="painel-pend-loading">
                <div class="cnx-loader-dinamico" aria-hidden="true">
                    <span class="ring-ext"></span>
                    <span class="ring-int"></span>
                    <span class="core-dot"></span>
                </div>
                <span>Carregando pendências...</span>
            </div>
        `;
    }

    try {
        const { data: { session } } = await window.db.auth.getSession();
        if (!session) {
            painel.classList.remove('visivel', 'multi-col');
            gridEl.innerHTML = '';
            return;
        }

        const uid = session.user.id;
        const [{ data: user }, { data: vincs }] = await Promise.all([
            window.db.from('usuarios').select('acesso_todos_almoxarifados, cargos(nome)').eq('id', uid).single(),
            window.db.from('usuario_almoxarifados').select('almoxarifado_id').eq('usuario_id', uid)
        ]);

        const cargoUpper = String(user?.cargos?.nome || '').toUpperCase();
        const isGestor = cargoUpper === 'ADMINISTRADOR' || cargoUpper.includes('SUPERVISOR') || !!user?.acesso_todos_almoxarifados;

        let almoxIds = (vincs || []).map(v => String(v.almoxarifado_id));
        const temSelecaoRodape = Array.isArray(window.almoxarifadosSelecionados) && window.almoxarifadosSelecionados.length > 0;
        if (temSelecaoRodape) {
            const selRodape = window.almoxarifadosSelecionados.map(String);
            almoxIds = isGestor ? selRodape : almoxIds.filter(id => selRodape.includes(id));
        }

        const filtroRestrito = !isGestor || temSelecaoRodape;
        const categorias = [];

        // ================= 1. AJUSTES MAC PENDENTES (EXIBE ORIGEM + DESTINO NO HINT) =================
        if (podeAjusteMac && (!filtroRestrito || almoxIds.length > 0)) {
            let qMac = window.db
                .from('coletas_mac')
                .select(`
                    id,
                    almoxarifado_id,
                    almoxarifado_destino_id,
                    almoxarifado_origem:almoxarifados!almoxarifado_id(codigo, descricao),
                    almoxarifado_destino:almoxarifados!almoxarifado_destino_id(codigo, descricao)
                `)
                .eq('status', 'PENDENTE');

            if (filtroRestrito) {
                const idsFmt = almoxIds.join(',');
                qMac = qMac.or(`almoxarifado_destino_id.in.(${idsFmt}),almoxarifado_id.in.(${idsFmt})`);
            }

            const { data: macs, error: errMac } = await qMac;
            if (errMac) console.error('Erro ao buscar MACs pendentes no painel:', errMac);

            const listaMac = macs || [];
            if (listaMac.length > 0) {
                const mapaAlmoxMac = {};
                listaMac.forEach(m => {
                    const origemId = String(m.almoxarifado_id || '');
                    const destinoId = String(m.almoxarifado_destino_id || m.almoxarifado_id || '');
                    if (!destinoId) return;

                    const pairKey = `${origemId}|${destinoId}`;
                    if (!mapaAlmoxMac[pairKey]) {
                        const origObj = m.almoxarifado_origem;
                        const destObj = m.almoxarifado_destino || m.almoxarifado_origem;
                        const descOrigem = origObj
                            ? `${window.fmtCod(origObj.codigo)} - ${origObj.descricao}`
                            : 'Não identificado';
                        const descDestino = destObj
                            ? `${window.fmtCod(destObj.codigo)} - ${destObj.descricao}`
                            : 'Não identificado';

                        mapaAlmoxMac[pairKey] = {
                            pairKey,
                            origemId,
                            destinoId,
                            descOrigem,
                            descDestino,
                            qtd: 0
                        };
                    }
                    mapaAlmoxMac[pairKey].qtd += 1;
                });

                const gruposMac = Object.values(mapaAlmoxMac).sort((a, b) =>
                    b.qtd - a.qtd ||
                    a.descOrigem.localeCompare(b.descOrigem, 'pt-BR', { sensitivity: 'base' }) ||
                    a.descDestino.localeCompare(b.descDestino, 'pt-BR', { sensitivity: 'base' })
                );

                categorias.push({
                    titulo: 'Ajustes MAC Pendentes',
                    badgeClass: 'laranja',
                    total: listaMac.length,
                    htmlItens: gruposMac.map(g => {
                        const rotuloQtd = g.qtd === 1 ? '1 REGISTRO' : `${g.qtd} REGISTROS`;
                        const hintTexto = `Origem: ${g.descOrigem} | Destino: ${g.descDestino}`;
                        return `
                            <div class="painel-pend-item" data-abrir-modulo="ajuste_estoque" data-pair-key="${g.pairKey}" data-origem-id="${g.origemId}" data-destino-id="${g.destinoId}" title="${hintTexto}">
                                <div class="painel-pend-item-topo">
                                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:190px;">${g.descOrigem}</span>
                                    <span style="color:#c2410c; flex-shrink:0;">${rotuloQtd}</span>
                                </div>
                                <div class="painel-pend-item-sub">Clique para abrir equipamentos do ajuste</div>
                            </div>
                        `;
                    }).join('')
                });
            }
        }

        // ================= 2. REQUISIÇÕES (POR ETAPA E RESPONSÁVEL) =================
        if (podeRequisicoes && (!filtroRestrito || almoxIds.length > 0)) {
            let qReq = window.db
                .from('requisicoes')
                .select(`
                    id, codigo, status, usuario_solicitante_id,
                    almoxarifado_requisitante_id, almoxarifado_abastecedor_id,
                    requisitante:almoxarifados!almoxarifado_requisitante_id(codigo, descricao),
                    abastecedor:almoxarifados!almoxarifado_abastecedor_id(codigo, descricao),
                    divergencias:requisicao_divergencias(id)
                `)
                .not('status', 'in', '(CANCELADA,REPROVADA)')
                .order('codigo', { ascending: false })
                .limit(60);

            if (filtroRestrito) {
                const idsFmt = almoxIds.map(id => `"${id}"`).join(',');
                qReq = qReq.or(`almoxarifado_requisitante_id.in.(${idsFmt}),almoxarifado_abastecedor_id.in.(${idsFmt})`);
            }

            const { data: reqs, error: errReq } = await qReq;
            if (errReq) console.error('Erro ao buscar requisições pendentes no painel:', errReq);

            const statusAguardandoReceb = ['ENVIADA', 'ENVIADO', 'EM TRANSITO', 'AGUARDANDO RECEBIMENTO'];
            const statusFechada = ['CONCLUIDA', 'CONCLUÍDA', 'RECEBIDA', 'CONCLUIDA COM DIVERGENCIA', 'CONCLUÍDA COM DIVERGÊNCIA'];

            const reqsFiltradas = [];
            (reqs || []).forEach(r => {
                const st = String(r.status || '').toUpperCase();
                const origId = String(r.almoxarifado_abastecedor_id || '');
                const destId = String(r.almoxarifado_requisitante_id || '');

                const pertenceOrigem = !filtroRestrito || almoxIds.includes(origId);
                const pertenceDestino = !filtroRestrito || almoxIds.includes(destId) || String(r.usuario_solicitante_id) === String(uid);

                const temDivergencia = st.includes('DIVERG') || (Array.isArray(r.divergencias) && r.divergencias.length > 0);
                const solicitanteDesc = r.requisitante ? `${window.fmtCod(r.requisitante.codigo)} - ${r.requisitante.descricao}` : '-';
                const origemDesc = r.abastecedor ? `${window.fmtCod(r.abastecedor.codigo)} - ${r.abastecedor.descricao}` : '-';

                if ((st === 'PENDENTE' || st === 'APROVADA') && pertenceOrigem) {
                    reqsFiltradas.push({
                        codigo: r.codigo,
                        etapa: st === 'PENDENTE' ? 'PENDENTE' : 'AGUARD. ENVIO',
                        cor: '#0369a1',
                        subtitulo: `Solicitante: ${solicitanteDesc}`
                    });
                    return;
                }

                if (statusAguardandoReceb.includes(st) && pertenceDestino) {
                    reqsFiltradas.push({
                        codigo: r.codigo,
                        etapa: 'AGUARD. RECEB.',
                        cor: '#6d28d9',
                        subtitulo: `Origem: ${origemDesc}`
                    });
                    return;
                }

                if (temDivergencia && statusFechada.includes(st) && pertenceOrigem) {
                    reqsFiltradas.push({
                        codigo: r.codigo,
                        etapa: 'COM DIVERGÊNCIA',
                        cor: '#dc2626',
                        subtitulo: `Solicitante: ${solicitanteDesc}`
                    });
                }
            });

            if (reqsFiltradas.length > 0) {
                categorias.push({
                    titulo: 'Requisições',
                    badgeClass: 'azul',
                    total: reqsFiltradas.length,
                    htmlItens: reqsFiltradas.map(r => {
                        const cod = String(r.codigo || '').padStart(6, '0');
                        return `
                            <div class="painel-pend-item" data-abrir-modulo="requisicoes">
                                <div class="painel-pend-item-topo">
                                    <span>REQ #${cod}</span>
                                    <span style="color:${r.cor}; font-weight:800;">${r.etapa}</span>
                                </div>
                                <div class="painel-pend-item-sub" title="${r.subtitulo}">${r.subtitulo}</div>
                            </div>
                        `;
                    }).join('')
                });
            }
        }

        // ================= 3. EMPRÉSTIMOS VENCIDOS =================
        if (podeEmprestimos && (!filtroRestrito || almoxIds.length > 0)) {
            const hojeIso = new Date().toISOString().split('T')[0];

            let qEmp = window.db
                .from('emprestimos')
                .select('id, codigo, responsavel, previsao_devolucao, status, almoxarifado_id, almoxarifado:almoxarifados(codigo, descricao)')
                .in('status', ['ATIVO', 'DEVOLUCAO PARCIAL', 'ATRASADO'])
                .lt('previsao_devolucao', hojeIso)
                .order('previsao_devolucao', { ascending: true })
                .limit(30);

            if (filtroRestrito) {
                qEmp = qEmp.in('almoxarifado_id', almoxIds);
            }

            const { data: emps, error: errEmp } = await qEmp;
            if (errEmp) console.error('Erro ao buscar empréstimos vencidos no painel:', errEmp);

            const listaEmp = emps || [];
            if (listaEmp.length > 0) {
                categorias.push({
                    titulo: 'Empréstimos Vencidos',
                    badgeClass: 'vermelho',
                    total: listaEmp.length,
                    htmlItens: listaEmp.map(emp => {
                        const cod = String(emp.codigo || '').padStart(6, '0');
                        const prevBr = emp.previsao_devolucao
                            ? new Date(emp.previsao_devolucao + 'T12:00:00').toLocaleDateString('pt-BR')
                            : '-';
                        const resp = emp.responsavel || 'Responsável não informado';
                        return `
                            <div class="painel-pend-item" data-abrir-modulo="emprestimos">
                                <div class="painel-pend-item-topo">
                                    <span>EMP #${cod}</span>
                                    <span style="color:#dc2626; font-weight:800;">VENC. ${prevBr}</span>
                                </div>
                                <div class="painel-pend-item-sub" title="${resp}">${resp}</div>
                            </div>
                        `;
                    }).join('')
                });
            }
        }

        if (categorias.length === 0 || idAtual !== 'dashboard') {
            painel.classList.remove('visivel', 'multi-col');
            gridEl.innerHTML = '';
            return;
        }

        const colunas = [];
        for (let i = 0; i < categorias.length; i += 2) {
            colunas.push(categorias.slice(i, i + 2));
        }

        painel.classList.toggle('multi-col', colunas.length > 1);

        gridEl.innerHTML = colunas.map(col => `
            <div class="painel-pend-col">
                ${col.map(cat => `
                    <div class="painel-pend-secao">
                        <div class="painel-pend-sub">
                            <span>${cat.titulo}</span>
                            <span class="painel-pend-badge ${cat.badgeClass}">${cat.total}</span>
                        </div>
                        <div class="painel-pend-lista">
                            ${cat.htmlItens}
                        </div>
                    </div>
                `).join('')}
            </div>
        `).join('');

        painel.classList.add('visivel');
        if (window.lucide) lucide.createIcons();
    } catch (err) {
        console.error('Erro ao carregar painel de pendências:', err);
        painel.classList.remove('visivel', 'multi-col');
        gridEl.innerHTML = '';
    } finally {
        if (btnRefresh) btnRefresh.disabled = false;
        if (iconRefresh) iconRefresh.classList.remove('lucide-spin');
    }
}

document.addEventListener('filtroAlmoxarifadosAlterado', () => {
    if (idAtual === 'dashboard') {
        const jaVisivel = document.getElementById('painel-pendencias-home')?.classList.contains('visivel');
        carregarPainelPendenciasHome(Boolean(jaVisivel));
    }
});

async function fazerLogout() {
    const conf = await window.appConfirm(
        'Sair do Sistema',
        'Tem certeza que deseja encerrar a sua sessão?',
        'warning',
        'Sim, sair',
        'Cancelar'
    );
    if (!conf) return;

    window.exibirAnimacaoLogout('Encerrando sua sessão com segurança...');

    try {
        await Promise.all([
            window.db.auth.signOut(),
            new Promise(resolve => setTimeout(resolve, 950))
        ]);
    } finally {
        window.location.replace('../index.html');
    }
}

// ================= UTILITÁRIO GLOBAL: POP-UPS E CONFIRMAÇÕES =================

window.appConfirm = function(title, message, type = 'warning', confirmText = 'Confirmar', cancelText = 'Cancelar') {
    if (!document.getElementById('style-cnx-popup-focus')) {
        const style = document.createElement('style');
        style.id = 'style-cnx-popup-focus';
        style.textContent = `
            #global-popup .popup-btn:focus,
            #global-popup .popup-btn:focus-visible,
            #global-popup .popup-btn.cnx-popup-focused {
                outline: 3px solid var(--cnx-orange) !important;
                outline-offset: 2px !important;
                box-shadow: 0 0 0 4px rgba(242, 101, 34, 0.25) !important;
                transform: translateY(-1px);
            }
        `;
        document.head.appendChild(style);
    }

    return new Promise((resolve) => {
        const popup = document.getElementById('global-popup');
        const titleEl = document.getElementById('popup-title');
        const msgEl = document.getElementById('popup-message');
        const iconEl = document.getElementById('popup-icon');
        const btnConfirm = document.getElementById('popup-btn-confirm');
        const btnCancel = document.getElementById('popup-btn-cancel');

        if (alertTimeout) clearTimeout(alertTimeout);
        confirmFocusTimers.forEach(t => clearTimeout(t));
        confirmFocusTimers = [];

        const elementoAnterior = document.activeElement;

        titleEl.innerText = title;
        msgEl.innerHTML = message;

        btnConfirm.innerText = confirmText;
        btnCancel.innerText = cancelText;

        iconEl.className = 'popup-icon-wrapper';
        btnConfirm.className = 'popup-btn confirm';
        btnCancel.className = 'popup-btn cancel';

        let iconName = 'info';
        if (type === 'warning') { iconName = 'alert-triangle'; iconEl.classList.add('warning'); }
        else if (type === 'error' || type === 'danger') { iconName = 'alert-circle'; iconEl.classList.add('error'); btnConfirm.classList.add('danger'); }
        else if (type === 'success') { iconName = 'check-circle'; iconEl.classList.add('success'); }
        else { iconEl.classList.add('info'); }

        iconEl.innerHTML = `<i data-lucide="${iconName}"></i>`;
        lucide.createIcons();

        const aplicarFocoBotao = (btnAlvo) => {
            if (!popup.classList.contains('show') || !btnAlvo) return;
            btnConfirm.classList.remove('cnx-popup-focused');
            btnCancel.classList.remove('cnx-popup-focused');
            btnAlvo.classList.add('cnx-popup-focused');
            try { btnAlvo.focus({ preventScroll: true }); } catch { btnAlvo.focus(); }
        };

        const onFocusConfirm = () => {
            btnCancel.classList.remove('cnx-popup-focused');
            btnConfirm.classList.add('cnx-popup-focused');
        };
        const onFocusCancel = () => {
            btnConfirm.classList.remove('cnx-popup-focused');
            btnCancel.classList.add('cnx-popup-focused');
        };

        btnConfirm.addEventListener('focus', onFocusConfirm);
        btnCancel.addEventListener('focus', onFocusCancel);

        const onKeyDownPopup = (e) => {
            if (!popup.classList.contains('show')) return;

            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Tab') {
                e.preventDefault();
                e.stopPropagation();
                if (btnConfirm.classList.contains('cnx-popup-focused') || document.activeElement === btnConfirm) {
                    aplicarFocoBotao(btnCancel);
                } else {
                    aplicarFocoBotao(btnConfirm);
                }
            } else if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                if (btnConfirm.classList.contains('cnx-popup-focused') || document.activeElement === btnConfirm) {
                    handleConfirm();
                } else {
                    handleCancel();
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                handleCancel();
            }
        };

        const handleConfirm = () => { fechar(); resolve(true); };
        const handleCancel = () => { fechar(); resolve(false); };

        btnConfirm.onclick = handleConfirm;
        btnCancel.onclick = handleCancel;

        btnConfirm.style.display = 'flex';
        btnCancel.style.display = 'flex';

        popup.classList.add('show');
        document.addEventListener('keydown', onKeyDownPopup, true);

        // Aplica foco inicial seguro no Cancelar/Sair após o paint e reforça após a transição
        requestAnimationFrame(() => aplicarFocoBotao(btnCancel));
        confirmFocusTimers.push(setTimeout(() => {
            if (popup.classList.contains('show') && document.activeElement !== btnConfirm) {
                aplicarFocoBotao(btnCancel);
            }
        }, 90));

        function fechar() {
            confirmFocusTimers.forEach(t => clearTimeout(t));
            confirmFocusTimers = [];
            document.removeEventListener('keydown', onKeyDownPopup, true);
            btnConfirm.removeEventListener('focus', onFocusConfirm);
            btnCancel.removeEventListener('focus', onFocusCancel);
            btnConfirm.classList.remove('cnx-popup-focused');
            btnCancel.classList.remove('cnx-popup-focused');
            popup.classList.remove('show');
            btnConfirm.onclick = null;
            btnCancel.onclick = null;
            if (elementoAnterior && typeof elementoAnterior.focus === 'function' && document.body.contains(elementoAnterior)) {
                try { elementoAnterior.focus(); } catch {}
            }
        }
    });
};

window.appAlert = function(title, message, type = 'info', tempoMs = 2500) {
    const popup = document.getElementById('global-popup');
    const titleEl = document.getElementById('popup-title');
    const msgEl = document.getElementById('popup-message');
    const iconEl = document.getElementById('popup-icon');
    const btnConfirm = document.getElementById('popup-btn-confirm');
    const btnCancel = document.getElementById('popup-btn-cancel');

    if (alertTimeout) clearTimeout(alertTimeout);

    titleEl.innerText = title;
    msgEl.innerHTML = message;
    
    iconEl.className = 'popup-icon-wrapper';
    
    let iconName = 'info';
    if (type === 'warning') { iconName = 'alert-triangle'; iconEl.classList.add('warning'); }
    else if (type === 'error' || type === 'danger') { iconName = 'alert-circle'; iconEl.classList.add('error'); }
    else if (type === 'success') { iconName = 'check-circle'; iconEl.classList.add('success'); }
    else { iconEl.classList.add('info'); }

    iconEl.innerHTML = `<i data-lucide="${iconName}"></i>`;
    lucide.createIcons();

    btnConfirm.style.display = 'none';
    btnCancel.style.display = 'none';

    popup.classList.add('show');

    alertTimeout = setTimeout(() => {
        popup.classList.remove('show');
    }, tempoMs);
};

window.abrirHistorico = async function(tabela, registroId) {
    window.almoxarifadosCacheMap = {}; window.usuariosCacheMap = {}; window.produtosCacheMap = {};
    
    try {
        const [resA, resU, resP] = await Promise.all([
            window.db.from('almoxarifados').select('id, codigo, descricao'),
            window.db.from('usuarios').select('id, nome_completo'),
            window.db.from('produtos').select('id, codigo, descricao')
        ]);
        if (resA.data) resA.data.forEach(a => window.almoxarifadosCacheMap[String(a.id).toLowerCase()] = `${window.fmtCod(a.codigo)} - ${a.descricao}`);
        if (resU.data) resU.data.forEach(u => window.usuariosCacheMap[String(u.id).toLowerCase()] = u.nome_completo);
        if (resP.data) resP.data.forEach(p => window.produtosCacheMap[String(p.id).toLowerCase()] = `${window.fmtCod(p.codigo)} - ${p.descricao}`);
    } catch (e) { console.error("Erro cache histórico:", e); }

    const modal = document.getElementById('global-historico-modal');
    const content = document.getElementById('historico-content');
    modal.classList.add('show');
    
    content.innerHTML = `<div style="text-align: center; padding: 4rem; color: #94a3b8;"><i data-lucide="loader-2" class="lucide-spin" style="width: 48px; height: 48px; color: var(--cnx-orange);"></i><p style="margin-top: 1.5rem; font-weight: 600;">Buscando registos e agrupando transações...</p></div>`;
    lucide.createIcons();

    try {
        let query = window.db.from('logs_auditoria').select('*, usuarios(nome_completo)').eq('tabela', tabela).eq('registro_id', registroId);
        const { data: logsReq, error } = await query;
        if (error) throw error;
        
        let todosLogs = logsReq || [];

        if (tabela === 'requisicoes' || tabela === 'emprestimos' || tabela === 'ajustes_estoque') {
            let idsFilhos = [];
            
            if (tabela === 'requisicoes') {
                const { data: itens } = await window.db.from('requisicao_itens').select('id').eq('requisicao_id', registroId);
                if (itens) idsFilhos = [...idsFilhos, ...itens.map(i => i.id)];
                
                const { data: diverg } = await window.db.from('requisicao_divergencias').select('id').eq('requisicao_id', registroId);
                if (diverg) idsFilhos = [...idsFilhos, ...diverg.map(d => d.id)];
                
                const { data: logsDeletados } = await window.db.from('logs_auditoria').select('registro_id').eq('tabela', 'requisicao_itens').eq('acao', 'DELETE').ilike(`dados_anteriores->>requisicao_id`, registroId);
                if (logsDeletados) idsFilhos = [...idsFilhos, ...logsDeletados.map(l => l.registro_id)];
            } 
            else if (tabela === 'emprestimos') {
                const { data: itens } = await window.db.from('emprestimo_itens').select('id').eq('emprestimo_id', registroId);
                if (itens) idsFilhos = [...idsFilhos, ...itens.map(i => i.id)];
                
                const { data: logsDeletados } = await window.db.from('logs_auditoria').select('registro_id').eq('tabela', 'emprestimo_itens').eq('acao', 'DELETE').ilike(`dados_anteriores->>emprestimo_id`, registroId);
                if (logsDeletados) idsFilhos = [...idsFilhos, ...logsDeletados.map(l => l.registro_id)];
            }
            else if (tabela === 'ajustes_estoque') {
                const { data: itens } = await window.db.from('coletas_mac').select('id').eq('ajuste_estoque_id', registroId);
                if (itens) idsFilhos = [...idsFilhos, ...itens.map(i => i.id)];
                
                const { data: logsDesvinculados } = await window.db.from('logs_auditoria').select('registro_id').eq('tabela', 'coletas_mac').ilike(`dados_anteriores->>ajuste_estoque_id`, registroId);
                if (logsDesvinculados) idsFilhos = [...idsFilhos, ...logsDesvinculados.map(l => l.registro_id)];
            }
            
            if (idsFilhos.length > 0) {
                idsFilhos = [...new Set(idsFilhos)]; 
                const { data: logsFilhos } = await window.db.from('logs_auditoria')
                    .select('*, usuarios(nome_completo)')
                    .in('registro_id', idsFilhos);
                if (logsFilhos) todosLogs = [...todosLogs, ...logsFilhos];
            }
        }

        todosLogs.sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));

        if (todosLogs.length === 0) {
            content.innerHTML = `<div style="text-align: center; padding: 4rem; color: #64748b;">Nenhum registo encontrado.</div>`; return;
        }

        let reqCriadaEmTime = 0;
        if (tabela === 'requisicoes' || tabela === 'emprestimos' || tabela === 'ajustes_estoque') {
            const logCriacaoReq = todosLogs.find(l => l.tabela === tabela && (l.acao === 'INSERT' || l.acao === 'CRIAR'));
            if (logCriacaoReq) reqCriadaEmTime = new Date(logCriacaoReq.criado_em).getTime();
        }

        let gruposTransacao = [];
        
        todosLogs.forEach(log => {
            const logTime = new Date(log.criado_em).getTime();
            const autor = log.usuarios ? log.usuarios.nome_completo : 'Sistema Automático';
            const acaoUpper = String(log.acao || '').toUpperCase();
            
            if (acaoUpper === 'INSERT' && (log.tabela === 'requisicao_itens' || log.tabela === 'emprestimo_itens' || log.tabela === 'coletas_mac')) {
                if (reqCriadaEmTime > 0 && Math.abs(logTime - reqCriadaEmTime) < 10000) return;
            }

            const detalhesHtml = formatarDadosLog(log.dados_anteriores, log.dados_novos, log.tabela);
            
            if (detalhesHtml === '' && acaoUpper === 'UPDATE') return;
            if (detalhesHtml === '' && acaoUpper === 'DELETE') return;

            let grupoEncontrado = gruposTransacao.find(g => g.autor === autor && Math.abs(g.tempoBase - logTime) <= 3000);
            
            if (grupoEncontrado) {
                grupoEncontrado.logs.push({ log, detalhesHtml });
            } else {
                gruposTransacao.push({
                    tempoBase: logTime,
                    autor: autor,
                    criado_em: log.criado_em,
                    logs: [{ log, detalhesHtml }]
                });
            }
        });

        let html = '<div class="timeline">';
        
        gruposTransacao.forEach(grupo => {
            const dataFormatada = new Date(grupo.criado_em).toLocaleString('pt-BR');
            let acaoCor = '#64748b'; let acaoIcon = 'activity'; let acaoTexto = 'ATUALIZADO';
            
            const temInsertPai = grupo.logs.some(l => (l.log.acao === 'INSERT' || l.log.acao === 'CRIAR') && l.log.tabela === tabela);
            const temDelete = grupo.logs.some(l => l.log.acao === 'DELETE' || l.log.acao === 'INATIVAR');
            const temUpdate = grupo.logs.some(l => l.log.acao === 'UPDATE' || l.log.acao === 'EDITAR');

            if (temInsertPai) { acaoCor = '#10b981'; acaoIcon = 'plus-circle'; acaoTexto = 'CRIADO'; } 
            else if (temUpdate) { acaoCor = '#f59e0b'; acaoIcon = 'edit-3'; acaoTexto = 'ATUALIZADO'; } 
            else if (temDelete) { acaoCor = '#ef4444'; acaoIcon = 'trash-2'; acaoTexto = 'ITENS EXCLUÍDOS'; }

            let htmlTransacaoCompleta = '';
            grupo.logs.forEach(l => {
                htmlTransacaoCompleta += l.detalhesHtml;
            });

            html += `
                <div class="timeline-item">
                    <div class="timeline-icon" style="background: ${acaoCor}15; color: ${acaoCor};">
                        <i data-lucide="${acaoIcon}"></i>
                    </div>
                    <div class="timeline-content">
                        <div class="timeline-header">
                            <strong style="color: ${acaoCor};">${acaoTexto}</strong>
                            <span>${dataFormatada}</span>
                        </div>
                        <div class="timeline-user"><i data-lucide="user"></i> ${grupo.autor}</div>
                        ${htmlTransacaoCompleta}
                    </div>
                </div>
            `;
        });
        
        content.innerHTML = html + '</div>';
        lucide.createIcons();
    } catch (err) { content.innerHTML = `<div style="text-align: center; padding: 3rem; color: #ef4444;">Falha ao buscar histórico.</div>`; }
};

function formatarDadosLog(antigos, novos, tabelaOrigem = null) {
    if (!antigos && !novos) return '';
    let html = '<div class="timeline-details" style="display:flex; flex-direction:column; gap:0.25rem; padding-top: 0.5rem; border-top: 1px dashed #e2e8f0; margin-top: 0.5rem;">';
    
    const chavesIgnoradas = [
        'id', 'created_at', 'modificado_em', 'atualizado_em', 'requisicao_id',
        'emprestimo_id', 'ajuste_estoque_id', 'senha', 'avatar_url', 'qtd_devolvida',
        'produto_snapshot', 'almoxarifado_snapshot', 'almoxarifado_origem_snapshot',
        'almoxarifado_destino_snapshot', 'almoxarifado_requisitante_snapshot',
        'almoxarifado_abastecedor_snapshot'
    ];
    
    if (tabelaOrigem === 'requisicao_itens' && antigos && novos && novos.qtd_enviada && antigos.qtd_enviada !== novos.qtd_enviada) {
        if (Number(novos.qtd_enviada) === Number(novos.qtd_aprovada)) chavesIgnoradas.push('qtd_enviada');
    }

    const rotulosAmigaveis = {
        'codigo': 'Código Interno', 'descricao': 'Descrição', 'status': 'Status', 'nome': 'Nome',
        'almoxarifado_abastecedor_id': 'Abastecedor (Origem)', 'almoxarifado_requisitante_id': 'Solicitante (Destino)',
        'usuario_atendente_id': 'Atendente', 'usuario_solicitante_id': 'Solicitante',
        'observacoes_solicitacao': 'Obs. Solicitação', 'dados_envio': 'Dados Envio', 'numero_pedido': 'Pedido ERP',
        'produto_id': 'Equipamento / Produto', 'qtd_solicitada': 'Qtd. Solicitada', 'qtd_aprovada': 'Qtd. Aprovada', 
        'qtd_enviada': 'Qtd. Enviada', 'qtd_recebida': 'Qtd. Conferida/Recebida', 'justificativa': 'Justificativa',
        'responsavel': 'Responsável Pelo Empréstimo', 'data_emprestimo': 'Data de Abertura', 
        'previsao_devolucao': 'Previsão de Devolução', 'data_devolucao': 'Devolução Efetiva',
        'qtd_emprestada': 'Qtd. de Saída (Emprestada)', 'observacoes': 'Observações Adicionais',
        'arquivo_assinatura': 'Documento de Assinatura (Ficha)',
        'produto_patrimonio_erp': 'Novo Patrimônio ERP',
        'mac': 'MAC (Gpon)',
        'numero_serie': 'Nº de Série',
        'nome_completo': 'Nome Completo',
        'ativo': 'Ativo',
        'acesso_todos_almoxarifados': 'Acesso a Todos os Almoxarifados',
        'historico_acessos': 'Acessos e Permissões',
        'permissoes': 'Permissões do Usuário'
    };

    const mapaTelas = { mobile: 'App Mobile (PWA)' };
    const mapaAcoes = {
        mobile: { acessar: 'Acessar App Mobile', coleta_mac: 'Coleta de MAC', requisicoes: 'Requisições' }
    };
    if (typeof menuEstrutura !== 'undefined') {
        Object.values(menuEstrutura).forEach(telas => {
            telas.forEach(t => {
                mapaTelas[t.id] = t.nome;
                mapaAcoes[t.id] = {};
                (t.acoes || []).forEach(a => { mapaAcoes[t.id][a.key] = a.label; });
            });
        });
    }

    const traduzirAcao = (mod, acao) => {
        if (mapaAcoes[mod] && mapaAcoes[mod][acao]) return mapaAcoes[mod][acao];
        const padrao = { view: 'Visualizar', create: 'Criar', edit: 'Editar', delete: 'Inativar/Excluir', approve: 'Aprovar/Reprovar', dispatch: 'Despachar', receive: 'Receber', return: 'Devolver', export: 'Exportar' };
        return padrao[acao] || acao.toUpperCase();
    };

    const parseJsonSeguro = (val) => {
        if (!val) return {};
        if (typeof val === 'object') return val;
        try { return JSON.parse(val); } catch { return {}; }
    };

    const renderBlocoDiff = (titulo, htmlAntigo, htmlNovo, labelAntigo = 'ANTERIOR:', labelNovo = 'NOVO:') => {
        const estiloLabelAntigo = labelAntigo === 'ANTERIOR:'
            ? 'text-decoration: line-through; opacity: 0.7; margin-bottom: 4px; font-size: 0.6rem; font-weight: 700;'
            : 'opacity: 0.85; margin-bottom: 4px; font-size: 0.6rem; font-weight: 700;';

        return `
        <div style="background: white; border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden; margin-bottom: 4px;">
            <div style="background: #f8fafc; padding: 4px 8px; font-size: 0.6rem; font-weight: 800; color: var(--cnx-blue); border-bottom: 1px solid #e2e8f0; text-transform: uppercase;">Modificação em: ${titulo}</div>
            <div style="display: flex; flex-direction: row; width: 100%;">
                <div style="flex: 1; padding: 6px 8px; background: #fef2f2; color: #991b1b; border-right: 1px solid #e2e8f0; font-family: inherit; font-size: 0.7rem; text-align: left;">
                    <div style="${estiloLabelAntigo}">${labelAntigo}</div>${htmlAntigo}
                </div>
                <div style="flex: 1; padding: 6px 8px; background: #ecfdf5; color: #065f46; font-family: inherit; font-size: 0.7rem; text-align: left;">
                    <div style="margin-bottom: 4px; font-size: 0.6rem; font-weight: 700;">${labelNovo}</div>${htmlNovo}
                </div>
            </div>
        </div>`;
    };

    const renderDiffMatrizPermissoes = (antPerms, novPerms) => {
        let out = '';
        const todosMods = [...new Set([...Object.keys(antPerms || {}), ...Object.keys(novPerms || {})])]
            .filter(mod => Object.keys(mapaTelas).length === 0 || !!mapaTelas[mod]);

        todosMods.forEach(mod => {
            const pAnt = (antPerms && antPerms[mod]) || {};
            const pNov = (novPerms && novPerms[mod]) || {};
            const todasAcoes = [...new Set([...Object.keys(pAnt), ...Object.keys(pNov)])];

            let linhasAnt = [];
            let linhasNov = [];

            todasAcoes.forEach(acao => {
                const vAnt = !!pAnt[acao];
                const vNov = !!pNov[acao];
                if (vAnt !== vNov) {
                    const nomeAcao = traduzirAcao(mod, acao);
                    linhasAnt.push(`<div><strong>${nomeAcao}:</strong> ${vAnt ? 'SIM' : 'NÃO'}</div>`);
                    linhasNov.push(`<div><strong>${nomeAcao}:</strong> ${vNov ? 'SIM' : 'NÃO'}</div>`);
                }
            });

            if (linhasAnt.length > 0) {
                const nomeTela = mapaTelas[mod] || mod.toUpperCase();
                out += renderBlocoDiff(`Permissões — ${nomeTela}`, linhasAnt.join(''), linhasNov.join(''));
            }
        });
        return out;
    };

    const formatarValorAmigavel = (chave, valor) => {
        if (valor === null || valor === '' || valor === undefined || valor === 'NULO') return '<span style="color: #94a3b8; font-style: italic;">Nenhum</span>';
        if (typeof valor === 'boolean') return valor ? 'SIM' : 'NÃO';
        if (typeof valor === 'object') return JSON.stringify(valor);
        
        const chaveLower = String(chave || '').toLowerCase();
        
        if (chaveLower === 'arquivo_assinatura' && typeof valor === 'string' && valor.includes('http')) {
            return `<span style="color:#10b981; font-weight:800; display:inline-flex; align-items:center; gap:4px;"><i data-lucide="file-check-2" style="width:14px; height:14px;"></i> FICHA DIGITALIZADA / ANEXADA</span>`;
        }
        
        if (chaveLower.includes('data') || chaveLower.includes('previsao')) {
            if (typeof valor === 'string' && valor.includes('-')) {
                const dateParts = valor.split('T')[0].split('-');
                if (dateParts.length === 3) return `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`;
            }
        }

        if (chaveLower.includes('almoxarifado') && typeof valor === 'string' && valor.length > 20) return window.almoxarifadosCacheMap[valor.toLowerCase()] || 'Almoxarifado Desconhecido';
        if (chaveLower.includes('usuario') && typeof valor === 'string' && valor.length > 20) return window.usuariosCacheMap[valor.toLowerCase()] || 'Usuário Desconhecido';
        if (chaveLower === 'produto_id' && typeof valor === 'string' && valor.length > 20) return window.produtosCacheMap[valor.toLowerCase()] || 'Equipamento Desconhecido';
        
        return String(valor);
    };

    const renderObjectDiff = (objAntigo, objNovo, chavePai = null) => {
        const sAnt = (typeof objAntigo === 'object' && objAntigo !== null) ? JSON.stringify(objAntigo) : String(objAntigo ?? '');
        const sNov = (typeof objNovo === 'object' && objNovo !== null) ? JSON.stringify(objNovo) : String(objNovo ?? '');

        if (sAnt !== sNov) {
            let vAntigo = chavePai ? formatarValorAmigavel(chavePai, objAntigo) : (objAntigo || 'Nenhum');
            let vNovo = chavePai ? formatarValorAmigavel(chavePai, objNovo) : (objNovo || 'Nenhum');
            if (typeof vAntigo === 'string') vAntigo = vAntigo.replace(/\n/g, '<br>');
            if (typeof vNovo === 'string') vNovo = vNovo.replace(/\n/g, '<br>');
            return { antigo: `<div style="margin-bottom: 2px;">${vAntigo}</div>`, novo: `<div style="margin-bottom: 2px;">${vNovo}</div>`, hasDiff: true };
        }
        return { antigo: '', novo: '', hasDiff: false };
    };

    let produtoDoContexto = '';
    if (tabelaOrigem === 'requisicao_itens' || tabelaOrigem === 'requisicao_divergencias' || tabelaOrigem === 'emprestimo_itens') {
        const prodSnap = (novos && novos.produto_snapshot) || (antigos && antigos.produto_snapshot) || null;
        const prodId = (novos && novos.produto_id) || (antigos && antigos.produto_id) || null;
        if (prodSnap) {
            produtoDoContexto = prodSnap;
        } else if (prodId && String(prodId).length > 20) {
            produtoDoContexto = window.produtosCacheMap[String(prodId).toLowerCase()] || 'Desconhecido';
        }
    } 
    else if (tabelaOrigem === 'coletas_mac') {
        const macInfo = (novos && novos.mac) || (antigos && antigos.mac) || null;
        if (macInfo) produtoDoContexto = `Equipamento MAC: ${macInfo}`;
    }

    if (antigos && novos) { // UPDATE
        let temAlteracao = false;
        let blocosDiff = '';
        for (const key in novos) {
            const labelKey = key.toLowerCase();
            if (chavesIgnoradas.includes(labelKey)) continue;

            // Comparação contextual entre etapas nos itens da requisição (só exibe se houver divergência)
            if (tabelaOrigem === 'requisicao_itens') {
                const valorAntigoVazio = antigos[key] === null || antigos[key] === undefined || antigos[key] === '';
                const valorNovoPreenchido = novos[key] !== null && novos[key] !== undefined && novos[key] !== '';

                if (valorAntigoVazio && valorNovoPreenchido) {
                    if (labelKey === 'qtd_aprovada') {
                        const qtdRef = novos.qtd_solicitada ?? antigos.qtd_solicitada;
                        if (Number(novos[key]) === Number(qtdRef)) continue;
                        temAlteracao = true;
                        blocosDiff += renderBlocoDiff(
                            'Qtd. Aprovada vs. Solicitada',
                            `<div style="margin-bottom: 2px;">${formatarValorAmigavel('qtd_solicitada', qtdRef)}</div>`,
                            `<div style="margin-bottom: 2px;">${formatarValorAmigavel('qtd_aprovada', novos[key])}</div>`,
                            'QTD. SOLICITADA:',
                            'QTD. APROVADA:'
                        );
                        continue;
                    }
                    if (labelKey === 'qtd_enviada') {
                        const qtdRef = novos.qtd_aprovada ?? antigos.qtd_aprovada ?? novos.qtd_solicitada ?? antigos.qtd_solicitada;
                        if (Number(novos[key]) === Number(qtdRef)) continue;
                        temAlteracao = true;
                        blocosDiff += renderBlocoDiff(
                            'Qtd. Enviada vs. Aprovada',
                            `<div style="margin-bottom: 2px;">${formatarValorAmigavel('qtd_aprovada', qtdRef)}</div>`,
                            `<div style="margin-bottom: 2px;">${formatarValorAmigavel('qtd_enviada', novos[key])}</div>`,
                            'QTD. APROVADA:',
                            'QTD. ENVIADA:'
                        );
                        continue;
                    }
                    if (labelKey === 'qtd_recebida') {
                        const qtdRef = novos.qtd_aprovada ?? antigos.qtd_aprovada ?? novos.qtd_enviada ?? antigos.qtd_enviada ?? novos.qtd_solicitada;
                        if (Number(novos[key]) === Number(qtdRef)) continue;
                        temAlteracao = true;
                        blocosDiff += renderBlocoDiff(
                            'Qtd. Conferida vs. Aprovada',
                            `<div style="margin-bottom: 2px;">${formatarValorAmigavel('qtd_aprovada', qtdRef)}</div>`,
                            `<div style="margin-bottom: 2px;">${formatarValorAmigavel('qtd_recebida', novos[key])}</div>`,
                            'QTD. APROVADA:',
                            'QTD. CONFERIDA:'
                        );
                        continue;
                    }
                }
            }

            if (labelKey === 'historico_acessos') {
                const antAcc = parseJsonSeguro(antigos[key]);
                const novAcc = parseJsonSeguro(novos[key]);

                if (String(antAcc.Cargo || '') !== String(novAcc.Cargo || '')) {
                    temAlteracao = true;
                    blocosDiff += renderBlocoDiff('Cargo', `<div>${antAcc.Cargo || 'Nenhum'}</div>`, `<div>${novAcc.Cargo || 'Nenhum'}</div>`);
                }
                if (String(antAcc.Almoxarifados || '') !== String(novAcc.Almoxarifados || '')) {
                    temAlteracao = true;
                    blocosDiff += renderBlocoDiff('Almoxarifados Vinculados', `<div>${antAcc.Almoxarifados || 'Nenhum'}</div>`, `<div>${novAcc.Almoxarifados || 'Nenhum'}</div>`);
                }
                const diffPerms = renderDiffMatrizPermissoes(antAcc.Permissoes, novAcc.Permissoes);
                if (diffPerms) { temAlteracao = true; blocosDiff += diffPerms; }
                continue;
            }

            if (labelKey === 'permissoes') {
                const diffPerms = renderDiffMatrizPermissoes(parseJsonSeguro(antigos[key]), parseJsonSeguro(novos[key]));
                if (diffPerms) { temAlteracao = true; blocosDiff += diffPerms; }
                continue;
            }

            const diffResult = renderObjectDiff(antigos[key], novos[key], key);
            if (diffResult.hasDiff) {
                temAlteracao = true;
                let keyLabel = rotulosAmigaveis[labelKey] || key.replace(/_/g, ' ');
                blocosDiff += renderBlocoDiff(keyLabel, diffResult.antigo, diffResult.novo);
            }
        }
        if (!temAlteracao) return ''; 
        if (produtoDoContexto) html += `<div style="font-size: 0.75rem; font-weight: 800; color: var(--cnx-orange); margin-bottom: 4px;">${produtoDoContexto}</div>`;
        html += blocosDiff;

    } else if (antigos && !novos) { // DELETE
        let linhasRemovido = '';
        for (const key in antigos) {
            const labelKey = key.toLowerCase();
            if (chavesIgnoradas.includes(labelKey)) continue;

            // Omite campos em branco/nulos nos dados do item removido
            const valRaw = antigos[key];
            if (valRaw === null || valRaw === undefined || valRaw === '' || valRaw === 'NULO') continue;

            const labelFormatado = (rotulosAmigaveis[labelKey] || key).replace(/_/g, ' ').toUpperCase();
            const valFmt = formatarValorAmigavel(key, valRaw);
            linhasRemovido += `<div style="margin-bottom: 2px;"><strong>${labelFormatado}:</strong> ${valFmt}</div>`;
        }

        if (!linhasRemovido) return '';

        if (produtoDoContexto) html += `<div style="font-size: 0.75rem; font-weight: 800; color: #ef4444; margin-bottom: 6px; text-decoration: line-through;">${produtoDoContexto}</div>`;
        html += `<div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 4px; padding: 8px; color: #991b1b; font-size: 0.7rem; text-align: left;">`;
        html += `<div style="font-weight: 800; margin-bottom: 4px; text-transform: uppercase; border-bottom: 1px solid #fecaca; padding-bottom: 4px;">Dados do Item Removido:</div>`;
        html += linhasRemovido;
        html += `</div>`;
        
    } else if (novos && !antigos) { // INSERT POSTERIOR
        if (tabelaOrigem === 'requisicao_divergencias') {
            html += `
                <div style="background: #fef2f2; border: 1px solid #fca5a5; border-radius: 4px; padding: 8px; font-size: 0.75rem;">
                    <div style="font-weight: 800; color: #991b1b; margin-bottom: 4px;">Divergência Registada:</div>
                    <div style="color: #7f1d1d; margin-bottom: 6px;">${produtoDoContexto}</div>
                    <div style="display: flex; gap: 15px; margin-top: 8px;">
                        <div><span style="font-size: 0.6rem; font-weight: 700;">QTD ENVIADA:</span> <strong style="color:var(--cnx-blue);">${novos.qtd_enviada}</strong></div>
                        <div><span style="font-size: 0.6rem; font-weight: 700;">QTD CONFERIDA:</span> <strong style="color:#16a34a;">${novos.qtd_recebida}</strong></div>
                    </div>
                </div>`;
        } else if (tabelaOrigem === 'requisicao_itens' || tabelaOrigem === 'emprestimo_itens') {
            if (produtoDoContexto) html += `<div style="font-size: 0.75rem; font-weight: 800; color: #10b981; margin-bottom: 6px;">NOVO ITEM ADICIONADO: ${produtoDoContexto}</div>`;
            html += `<div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 4px; padding: 8px; color: #065f46; font-size: 0.7rem; text-align: left;">`;
            html += `<div><strong>QTD DE SAÍDA:</strong> ${novos.qtd_solicitada || novos.qtd_emprestada || 1}</div>`;
            html += `</div>`;
        } else {
            return '';
        }
    }
    
    html += '</div>';
    return html;
}

// UTILITÁRIO GLOBAL: Trailing Upper
window.applyTrailingUpper = function(text) {
    if (!text) return text;
    return text.slice(0, -1).toUpperCase() + text.slice(-1);
};
document.addEventListener('input', (e) => {
    if (e.target && e.target.classList.contains('input-upper')) {
        let val = e.target.value;
        if(val.length > 0) e.target.value = window.applyTrailingUpper(val);
        clearTimeout(e.target.upperTimeout);
        e.target.upperTimeout = setTimeout(() => { e.target.value = e.target.value.toUpperCase(); }, 600);
    }
});

// ================= UTILITÁRIO GLOBAL: ORDENAÇÃO DE TABELAS =================
window.ordenarDadosTabela = function(lista, sortConfig) {
    if (!sortConfig.key) return lista;
    return lista.sort((a, b) => {
        let valA = a[sortConfig.key];
        let valB = b[sortConfig.key];
        
        if (valA === null || valA === undefined) valA = '';
        if (valB === null || valB === undefined) valB = '';
        
        if (!isNaN(valA) && !isNaN(valB) && valA !== '' && valB !== '') {
            valA = Number(valA);
            valB = Number(valB);
        } else {
            valA = String(valA).toUpperCase();
            valB = String(valB).toUpperCase();
        }
        
        if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
        if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
    });
};

window.configurarOrdenacaoTabela = function(containerEl, sortConfig, callbackAtualizacao) {
    containerEl.querySelectorAll('.sort-col').forEach(th => {
        th.addEventListener('click', (e) => {
            const col = e.currentTarget.dataset.col;
            if (!col) return;
            
            if (sortConfig.key === col) { 
                sortConfig.direction = sortConfig.direction === 'asc' ? 'desc' : 'asc'; 
            } else { 
                sortConfig.key = col; 
                sortConfig.direction = 'asc'; 
            }
            
            containerEl.querySelectorAll('.sort-col').forEach(el => {
                const icone = el.querySelector('i');
                if (icone) {
                    icone.setAttribute('data-lucide', 'chevron-down');
                    icone.style.opacity = '0.3';
                    icone.style.color = 'inherit';
                }
            });
            
            const iconeAtual = e.currentTarget.querySelector('i');
            if (iconeAtual) {
                iconeAtual.setAttribute('data-lucide', sortConfig.direction === 'asc' ? 'chevron-up' : 'chevron-down');
                iconeAtual.style.opacity = '1';
                iconeAtual.style.color = 'var(--cnx-orange)';
            }
            lucide.createIcons();
            
            if (typeof callbackAtualizacao === 'function') {
                callbackAtualizacao();
            }
        });
    });
};


// ================= GESTÃO DE JANELAS (SPA Window Manager) =================
const appContentInner = document.getElementById('app-content-inner');
let timeoutJanelas = {};
let historicoNavegacao = ['dashboard'];
let janelasAbertas = {}; 
let idAtual = null; 

const sidebarPanel = document.getElementById('sidebar-panel');
const menuEstrutura = {
    'Cadastros': [
        {
            id: 'produtos', nome: 'Produtos', icone: 'box',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'create', label: 'Criar' },
                { key: 'edit', label: 'Editar' },
                { key: 'delete', label: 'Inativar' }
            ]
        },
        {
            id: 'almoxarifados', nome: 'Almoxarifados', icone: 'warehouse',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'create', label: 'Criar' },
                { key: 'edit', label: 'Editar' },
                { key: 'delete', label: 'Inativar' }
            ]
        },
        {
            id: 'usuarios', nome: 'Usuários', icone: 'users',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'create', label: 'Criar' },
                { key: 'edit', label: 'Editar' },
                { key: 'delete', label: 'Inativar' }
            ]
        }
    ],
    'Movimentações': [
        {
            id: 'requisicoes', nome: 'Requisição e Envio', icone: 'truck',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'create', label: 'Criar' },
                { key: 'edit', label: 'Editar' },
                { key: 'delete', label: 'Excluir' },
                { key: 'approve', label: 'Aprovar/Reprovar' },
                { key: 'dispatch', label: 'Despachar' },
                { key: 'receive', label: 'Receber' }
            ]
        },
        {
            id: 'emprestimos', nome: 'Empréstimos', icone: 'wrench',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'create', label: 'Criar' },
                { key: 'edit', label: 'Editar' },
                { key: 'return', label: 'Devolver' },
                { key: 'delete', label: 'Cancelar' }
            ]
        },
        {
            id: 'coleta_mac', nome: 'Coleta de MAC', icone: 'cpu',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'create', label: 'Coletar' },
                { key: 'edit', label: 'Editar' },
                { key: 'delete', label: 'Excluir' }
            ]
        },
        {
            id: 'ajuste_estoque', nome: 'Ajuste de Estoque', icone: 'layers',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'create', label: 'Criar' },
                { key: 'edit', label: 'Editar' },
                { key: 'delete', label: 'Cancelar/Excluir' }
            ]
        }
    ],
    'Relatórios': [
        {
            id: 'rel_requisicoes', nome: 'Rel. Requisições', icone: 'file-spreadsheet',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'export', label: 'Exportar (PDF/CSV)' }
            ]
        },
        {
            id: 'rel_emprestimos', nome: 'Rel. Empréstimos', icone: 'clipboard-list',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'export', label: 'Exportar (PDF/CSV)' }
            ]
        },
        {
            id: 'rel_ajustes_mac', nome: 'Rel. Ajustes de MAC', icone: 'cpu',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'export', label: 'Exportar (PDF/CSV)' }
            ]
        }
    ],
    'Configurações': [
        {
            id: 'cfg_conta', nome: 'Minha Conta', icone: 'user-cog',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'edit', label: 'Alterar Foto/Senha' }
            ]
        },
        {
            id: 'cfg_regras', nome: 'Regras de Operação', icone: 'sliders',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'edit', label: 'Alterar' }
            ]
        },
        {
            id: 'cfg_buckets', nome: 'Retenção de Buckets', icone: 'hard-drive',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'edit', label: 'Alterar Prazo' },
                { key: 'delete', label: 'Executar Limpeza' }
            ]
        },
        {
            id: 'cfg_cargos', nome: 'Gestão de Cargos', icone: 'shield',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'create', label: 'Criar' },
                { key: 'edit', label: 'Editar' },
                { key: 'delete', label: 'Excluir' }
            ]
        },
        {
            id: 'cfg_auditoria', nome: 'Auditoria', icone: 'activity',
            acoes: [
                { key: 'view', label: 'Visualizar' },
                { key: 'export', label: 'Exportar (PDF/CSV)' }
            ]
        },
        {
            id: 'cfg_backup', nome: 'Backup e Importação', icone: 'database-backup',
            acoes: [
                { key: 'view', label: 'Exportar Tabelas' },
                { key: 'create', label: 'Importar Dados' }
            ]
        },
        {
            id: 'cfg_sobre', nome: 'Sobre (Link)', icone: 'info',
            acoes: [
                { key: 'edit', label: 'Alterar Link' }
            ]
        }
    ]
};

function renderizarSidebar() {
    let bodyHtml = '';

    for (const [cat, items] of Object.entries(menuEstrutura)) {
        let itemsHtml = '';
        items.forEach(item => {
            if (janelasAbertas[item.id] && item.id !== idAtual) {
                itemsHtml += `
                    <div class="sidebar-item">
                        <div class="item-info" tabindex="0" data-rota="${item.id}" onclick="restaurarJanela('${item.id}')" style="flex:1;">
                            <i data-lucide="${item.icone}" class="item-icon"></i> ${item.nome}
                        </div>
                        <button type="button" class="btn-close-sidebar" onclick="fecharJanelaPeloSidebar(event, '${item.id}')" title="Fechar Tela (Del)">
                            <i data-lucide="x"></i>
                        </button>
                    </div>
                `;
            }
        });
        if (itemsHtml) bodyHtml += `<div class="sidebar-category">${cat}</div>${itemsHtml}`;
    }

    if (janelasAbertas['configuracoes'] && idAtual !== 'configuracoes') {
        bodyHtml += `
            <div class="sidebar-category">Sistema</div>
            <div class="sidebar-item">
                <div class="item-info" tabindex="0" data-rota="configuracoes" onclick="restaurarJanela('configuracoes')" style="flex:1;">
                    <i data-lucide="settings" class="item-icon"></i> Configurações
                </div>
                <button type="button" class="btn-close-sidebar" onclick="fecharJanelaPeloSidebar(event, 'configuracoes')" title="Fechar Tela (Del)">
                    <i data-lucide="x"></i>
                </button>
            </div>
        `;
    }

    const temTelasMinimizadas = bodyHtml !== '';
    const btnFecharTudo = temTelasMinimizadas
        ? `<button type="button" class="btn-close-all-sidebar" onclick="fecharTodasJanelas(event)" title="Fechar todas as telas abertas" style="background: none; border: none; color: #94a3b8; font-size: 0.68rem; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: 4px; transition: color 0.15s ease, background-color 0.15s ease;">
                <i data-lucide="x-circle" style="width: 12px; height: 12px;"></i>
                <span>Fechar tudo</span>
           </button>`
        : '';

    const headerHtml = `
        <div class="sidebar-header" style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
            <span>Telas Abertas</span>
            ${btnFecharTudo}
        </div>
    `;

    sidebarPanel.innerHTML = headerHtml + (temTelasMinimizadas
        ? bodyHtml
        : '<div style="padding: 1.5rem; text-align: center; color: #94a3b8; font-size: 0.75rem;">Nenhuma tela minimizada.</div>');

    lucide.createIcons();
}

async function navegarPara(rota) {
    document.querySelectorAll('.dropdown-menu').forEach(el => el.classList.remove('show'));
    if (rota === idAtual) return;

    if (rota !== 'dashboard' && !window.temPermissao(rota, 'view')) {
        window.appAlert('Acesso Negado', 'Você não tem permissão para acessar esta tela.', 'error');
        return;
    }

    document.getElementById('painel-pendencias-home')?.classList.remove('visivel');

    if (idAtual && idAtual !== 'dashboard') {
        const frameAtual = document.getElementById('janela-' + idAtual);
        if (frameAtual) {
            frameAtual.classList.add('minimized');
            timeoutJanelas[idAtual] = setTimeout(() => { 
                if(frameAtual.classList.contains('minimized')) frameAtual.style.display = 'none'; 
            }, 300); 
        }
    }

    idAtual = rota;
    if (historicoNavegacao[historicoNavegacao.length-1] !== rota) historicoNavegacao.push(rota);

    if (rota === 'dashboard') {
        document.body.classList.remove('compact-mode');
        appContentInner.innerHTML = `
            <div id="dashboard-welcome" style="position:relative; width:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; color:#64748b;">
                <img src="../assets/imagens/Logo.png" alt="Logo" style="width:80px; margin-bottom:1rem; opacity:0.5; filter:grayscale(1);">
                <h2>Bem-vindo ao Smart CNX</h2>
                <p>Selecione uma opção no menu acima para começar.</p>
            </div>
        `;
        for (const r in janelasAbertas) {
            appContentInner.appendChild(janelasAbertas[r].node);
            janelasAbertas[r].node.style.display = 'none';
        }
        renderizarSidebar();
        carregarPainelPendenciasHome();
        return;
    }
    
    document.body.classList.add('compact-mode');
    
    const dashContent = document.getElementById('dashboard-welcome');
    if (dashContent) dashContent.remove();

    if (janelasAbertas[rota]) {
        if (timeoutJanelas[rota]) clearTimeout(timeoutJanelas[rota]);
        
        const f = janelasAbertas[rota].node;
        if (!f.parentNode) appContentInner.appendChild(f);
        
        f.style.display = 'flex'; 
        f.classList.remove('maximized');
        janelasAbertas[rota].isMaximized = false;
        
        setTimeout(() => { f.classList.remove('minimized'); }, 10);
        renderizarSidebar();
        
        const evt = new CustomEvent('telaRestaurada', { detail: { rota } });
        document.dispatchEvent(evt);
        return;
    }

    const currentFrame = document.createElement('div');
    currentFrame.id = `janela-${rota}`;
    currentFrame.className = `window-frame`; 
    currentFrame.innerHTML = `
        <div class="window-controls-trigger"></div>
        <div class="window-controls">
            <button class="w-btn minimize" data-shortcut="-" onclick="minimizarJanela('${rota}')" title="Minimizar (Alt + -)"><i data-lucide="minus"></i></button>
            <button class="w-btn maximize" data-shortcut="+" onclick="toggleMaximizar('${rota}')" title="Maximizar / Restaurar (Alt + +)"><i data-lucide="maximize-2"></i></button>
            <button class="w-btn close" onclick="fecharJanela('${rota}')" title="Fechar (ESC)"><i data-lucide="x"></i></button>
        </div>
        <div class="content-injector" style="flex:1; display:flex; flex-direction:column; overflow:hidden;">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; color:var(--cnx-blue);">
                <i data-lucide="loader-2" class="lucide-spin"></i>
            </div>
        </div>
    `;
    appContentInner.appendChild(currentFrame);
    lucide.createIcons();

    const injector = currentFrame.querySelector('.content-injector');

    try {
        const response = await fetch(`pages/${rota}.html`);
        if (!response.ok) throw new Error();
        injector.innerHTML = await response.text();
        lucide.createIcons();

        janelasAbertas[rota] = { node: currentFrame, isMaximized: false };

        const scriptId = `script-${rota}`;
        if (document.getElementById(scriptId)) document.getElementById(scriptId).remove();
        const scriptTag = document.createElement('script');
        scriptTag.id = scriptId;
        scriptTag.src = `js/${rota}.js?v=${Date.now()}`; 
        document.body.appendChild(scriptTag);
        
    } catch (error) {
        injector.innerHTML = `<div style="text-align: center; margin: 2rem auto; color: #ef4444;"><i data-lucide="alert-triangle" style="width: 48px; height: 48px; margin-bottom: 1rem;"></i><h2>Módulo Indisponível</h2></div>`;
        lucide.createIcons();
    }
    renderizarSidebar();
}

window.minimizarJanela = function(rota) {
    if (idAtual === rota) {
        const frame = document.getElementById(`janela-${rota}`);
        frame.classList.add('minimized');
        
        timeoutJanelas[rota] = setTimeout(() => { 
            if(frame.classList.contains('minimized')) frame.style.display = 'none'; 
        }, 300);
        
        historicoNavegacao = historicoNavegacao.filter(r => r !== rota);
        const prev = historicoNavegacao[historicoNavegacao.length-1] || 'dashboard';
        idAtual = null; 
        navegarPara(prev);
    }
};

window.toggleMaximizar = function(rota) {
    const frame = document.getElementById(`janela-${rota}`);
    if (janelasAbertas[rota]) {
        janelasAbertas[rota].isMaximized = !janelasAbertas[rota].isMaximized;
        if (janelasAbertas[rota].isMaximized) {
            frame.classList.add('maximized');
        } else {
            frame.classList.remove('maximized');
        }
    }
};

window.fecharJanela = async function(rota) {
    if (rota === 'configuracoes' && typeof window.verificarAlteracoesConfiguracoes === 'function') {
        const podeFechar = await window.verificarAlteracoesConfiguracoes();
        if (!podeFechar) return;
    }

    const frame = document.getElementById(`janela-${rota}`);
    if (frame) frame.remove();
    delete janelasAbertas[rota];
    
    const scr = document.getElementById(`script-${rota}`);
    if (scr) scr.remove();
    
    historicoNavegacao = historicoNavegacao.filter(r => r !== rota);
    
    if (idAtual === rota) {
        const prev = historicoNavegacao[historicoNavegacao.length-1] || 'dashboard';
        idAtual = null;
        navegarPara(prev);
    } else {
        renderizarSidebar();
    }
};

window.fecharJanelaPeloSidebar = function(e, rota) {
    e.stopPropagation(); 
    fecharJanela(rota);
};

window.fecharTodasJanelas = async function(e) {
    if (e) e.stopPropagation();

    const rotas = Object.keys(janelasAbertas);
    for (const rota of rotas) {
        await window.fecharJanela(rota);
    }

    sidebarPanel?.classList.remove('cnx-sidebar-open');
    renderizarSidebar();
};

window.restaurarJanela = function(rota) {
    navegarPara(rota);
};

window.minimizarTodasJanelas = function() {
    document.querySelectorAll('.dropdown-menu').forEach(el => el.classList.remove('show'));

    for (const rota in janelasAbertas) {
        if (timeoutJanelas[rota]) clearTimeout(timeoutJanelas[rota]);
        const frame = janelasAbertas[rota]?.node;
        if (frame) {
            frame.classList.add('minimized');
            frame.style.display = 'none';
        }
    }

    if (idAtual !== 'dashboard') {
        navegarPara('dashboard');
    } else {
        renderizarSidebar();
    }
};

window.abrirMinhaConta = async function() {
    await navegarPara('configuracoes');

    const btnMinhaConta = document.querySelector('#janela-configuracoes .cfg-tab-btn[data-target="cfg-tab-conta"]');
    if (btnMinhaConta) {
        btnMinhaConta.click();
    }
};

// ================= MONITOR DE SESSÃO ATIVA (INATIVIDADE + CONTADOR 60s) =================
(function setupMonitorSessao() {
    let sessaoUserId = null;
    let tempoInatividadeMs = 15 * 60 * 1000;
    let ultimaInteracao = Date.now();
    let intervalChecagem = null;
    let intervalContagem = null;
    let segundosRestantes = 60;
    let avisoAberto = false;
    let eventosRegistrados = false;

    function garantirModalSessao() {
        if (document.getElementById('modal-sessao-expirando')) return;

        document.body.insertAdjacentHTML('beforeend', `
            <div id="modal-sessao-expirando" class="custom-popup-overlay" style="z-index: 20000;">
                <div class="custom-popup-box" style="max-width: 400px; padding: 1.75rem 1.5rem; text-align: center;">
                    <h3 style="margin: 0 0 6px 0; color: var(--cnx-blue); font-size: 1.05rem; font-weight: 800;">
                        Sessão Prestes a Expirar
                    </h3>
                    <p style="margin: 0 0 1.1rem 0; font-size: 0.8rem; color: #64748b; line-height: 1.4;">
                        Nenhuma interação foi detectada recentemente. Sua sessão será encerrada automaticamente em:
                    </p>

                    <!-- Relógio Analógico + Digital -->
                    <div style="position: relative; width: 132px; height: 132px; margin: 0 auto 1.25rem auto; display: flex; align-items: center; justify-content: center;">
                        <svg width="132" height="132" viewBox="0 0 132 132" style="transform: rotate(-90deg);">
                            <circle cx="66" cy="66" r="56" fill="#f8fafc" stroke="#e2e8f0" stroke-width="8"></circle>
                            <circle id="sessao-ring-progresso" cx="66" cy="66" r="56" fill="none" stroke="var(--cnx-orange)" stroke-width="8" stroke-linecap="round" stroke-dasharray="351.86" stroke-dashoffset="0" style="transition: stroke-dashoffset 0.9s linear, stroke 0.3s;"></circle>
                        </svg>
                        <div id="sessao-ponteiro" style="position: absolute; top: 14px; left: 50%; width: 3px; height: 52px; margin-left: -1.5px; background: var(--cnx-blue); border-radius: 99px; transform-origin: bottom center; transform: rotate(0deg); transition: transform 0.9s linear; opacity: 0.35;"></div>
                        <div style="position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; background: white; width: 78px; height: 78px; border-radius: 50%; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
                            <span id="sessao-contador-digital" style="font-size: 1.45rem; font-weight: 900; color: var(--cnx-blue); font-variant-numeric: tabular-nums; line-height: 1;">01:00</span>
                            <span style="font-size: 0.6rem; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-top: 2px;">segundos</span>
                        </div>
                    </div>

                    <div class="popup-actions" style="display: flex; gap: 10px; justify-content: center;">
                        <button type="button" id="btn-sessao-sair" class="popup-btn cancel" style="flex: 1; justify-content: center;">Sair Agora</button>
                        <button type="button" id="btn-sessao-continuar" class="popup-btn confirm" style="flex: 1; justify-content: center;">Continuar</button>
                    </div>
                </div>
            </div>
        `);

        document.getElementById('btn-sessao-continuar').addEventListener('click', () => {
            fecharAvisoSessao();
            ultimaInteracao = Date.now();
        });

        document.getElementById('btn-sessao-sair').addEventListener('click', () => {
            encerrarSessaoPorInatividade();
        });
    }

    async function carregarTempoSessao(userId) {
        try {
            const [resUser, resCfg] = await Promise.all([
                window.db.from('usuarios').select('tempo_sessao_minutos').eq('id', userId).maybeSingle(),
                window.db.from('configuracoes_sistema').select('valor').eq('chave', 'regras').maybeSingle()
            ]);

            if (resUser.error) console.warn('[Sessão] Erro ao ler tempo_sessao_minutos do usuário:', resUser.error.message);

            const tempoUser = Number(resUser.data?.tempo_sessao_minutos);
            const tempoPadrao = Number(resCfg.data?.valor?.tempo_sessao_minutos);

            const minutosFinais = (tempoUser > 0) ? tempoUser : ((tempoPadrao > 0) ? tempoPadrao : 15);
            tempoInatividadeMs = minutosFinais * 60 * 1000;
            console.log(`[Sessão] Monitor ativo: ${minutosFinais} min de inatividade.`);
        } catch (err) {
            console.warn('[Sessão] Usando padrão de 15 min:', err);
            tempoInatividadeMs = 15 * 60 * 1000;
        }
    }

    function atualizarVisorRelogio() {
        const digital = document.getElementById('sessao-contador-digital');
        const ring = document.getElementById('sessao-ring-progresso');
        const ponteiro = document.getElementById('sessao-ponteiro');

        const mins = String(Math.floor(segundosRestantes / 60)).padStart(2, '0');
        const segs = String(segundosRestantes % 60).padStart(2, '0');
        if (digital) {
            digital.innerText = `${mins}:${segs}`;
            digital.style.color = segundosRestantes <= 15 ? '#dc2626' : 'var(--cnx-blue)';
        }

        const circunferencia = 351.86;
        const fracao = (60 - segundosRestantes) / 60;
        if (ring) {
            ring.style.strokeDashoffset = String(circunferencia * fracao);
            ring.style.stroke = segundosRestantes <= 15 ? '#dc2626' : 'var(--cnx-orange)';
        }

        if (ponteiro) {
            const graus = (60 - segundosRestantes) * 6;
            ponteiro.style.transform = `rotate(${graus}deg)`;
        }
    }

    function abrirAvisoSessao() {
        if (avisoAberto) return;
        garantirModalSessao();
        avisoAberto = true;
        segundosRestantes = 60;
        atualizarVisorRelogio();

        const modal = document.getElementById('modal-sessao-expirando');
        if (modal) modal.classList.add('show');

        if (intervalContagem) clearInterval(intervalContagem);
        intervalContagem = setInterval(() => {
            segundosRestantes -= 1;
            if (segundosRestantes <= 0) {
                segundosRestantes = 0;
                atualizarVisorRelogio();
                encerrarSessaoPorInatividade();
                return;
            }
            atualizarVisorRelogio();
        }, 1000);
    }

    function fecharAvisoSessao() {
        avisoAberto = false;
        if (intervalContagem) {
            clearInterval(intervalContagem);
            intervalContagem = null;
        }
        document.getElementById('modal-sessao-expirando')?.classList.remove('show');
    }

    async function encerrarSessaoPorInatividade() {
        fecharAvisoSessao();
        if (intervalChecagem) clearInterval(intervalChecagem);
        window.exibirAnimacaoLogout('Sessão expirada por inatividade...');
        try {
            await Promise.all([
                window.db.auth.signOut(),
                new Promise(resolve => setTimeout(resolve, 950))
            ]);
        } finally {
            window.location.replace('../index.html');
        }
    }

    function registrarInteracao() {
        if (avisoAberto) return;
        ultimaInteracao = Date.now();
    }

    function iniciarLoopChecagem() {
        if (!eventosRegistrados) {
            eventosRegistrados = true;
            ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'].forEach(evt => {
                document.addEventListener(evt, registrarInteracao, { passive: true });
            });
        }

        ultimaInteracao = Date.now();
        if (intervalChecagem) clearInterval(intervalChecagem);
        intervalChecagem = setInterval(() => {
            if (avisoAberto) return;
            if (Date.now() - ultimaInteracao >= tempoInatividadeMs) {
                abrirAvisoSessao();
            }
        }, 1000);
    }

    window.iniciarMonitorSessao = async function(userId) {
        if (!userId) {
            const { data: { session } } = await window.db.auth.getSession();
            userId = session?.user?.id || null;
        }
        if (!userId) return;

        sessaoUserId = userId;
        await carregarTempoSessao(userId);
        iniciarLoopChecagem();
    };

    window.atualizarMonitorSessao = async function() {
        if (!sessaoUserId) {
            const { data: { session } } = await window.db.auth.getSession();
            sessaoUserId = session?.user?.id || null;
        }
        if (!sessaoUserId) return;

        fecharAvisoSessao();
        await carregarTempoSessao(sessaoUserId);
        iniciarLoopChecagem();
    };
})();

// Tecla ESC fecha modais ou popup primeiro. Depois fecha janela
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const popup = document.getElementById('global-popup');
        if (popup && popup.classList.contains('show')) {
            const btnCancel = document.getElementById('popup-btn-cancel');
            if(btnCancel && window.getComputedStyle(btnCancel).display !== 'none') {
                btnCancel.click(); 
            } else {
                clearTimeout(alertTimeout);
                popup.classList.remove('show');
            }
            return;
        }
        
        const histModal = document.getElementById('global-historico-modal');
        if (histModal && histModal.classList.contains('show')) {
            histModal.classList.remove('show');
            return;
        }

        const modals = document.querySelectorAll('.modal-overlay');
        let modalAberto = false;
        modals.forEach(m => {
            if (window.getComputedStyle(m).display !== 'none') {
                modalAberto = true;
                const btnCancel = m.querySelector('#btn-cancelar-modal');
                if (btnCancel) btnCancel.click();
                else m.style.display = 'none'; 
            }
        });
        if (modalAberto) return;
        
        if (idAtual && idAtual !== 'dashboard') {
            fecharJanela(idAtual);
        }
    }
});

// ================= UTILITÁRIO GLOBAL: SCROLL INFINITO EM TABELAS =================
window.renderizarTabelaScroll = function(tbody, lista, renderRowFn, options = {}) {
    if (!tbody) return;

    const {
        pageSize = 40,
        colspan = tbody.closest('table')?.querySelectorAll('thead th').length || 6,
        emptyMessage = 'Nenhum registro encontrado.',
        scrollContainer = tbody.closest('.table-scroll-wrapper') || tbody.parentElement?.parentElement,
        onBatchRendered = null
    } = options;

    const dados = Array.isArray(lista) ? lista : [];
    let indiceAtual = 0;
    let carregando = false;

    if (scrollContainer) {
        scrollContainer.scrollTop = 0;
    }

    if (dados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align:center; padding: 2rem; color:#64748b;">${emptyMessage}</td></tr>`;
        if (scrollContainer) scrollContainer._carregarMaisScroll = null;
        return;
    }

    function renderizarProximoLote() {
        if (carregando || indiceAtual >= dados.length) return;
        carregando = true;

        const rowLoader = tbody.querySelector('.scroll-load-more-row');
        if (rowLoader) rowLoader.remove();

        const fim = Math.min(indiceAtual + pageSize, dados.length);
        let htmlLote = '';
        for (let i = indiceAtual; i < fim; i++) {
            htmlLote += renderRowFn(dados[i], i);
        }

        if (indiceAtual === 0) {
            tbody.innerHTML = htmlLote;
        } else {
            tbody.insertAdjacentHTML('beforeend', htmlLote);
        }

        indiceAtual = fim;

        if (indiceAtual < dados.length) {
            const restantes = dados.length - indiceAtual;
            tbody.insertAdjacentHTML('beforeend', `
                <tr class="scroll-load-more-row" style="cursor: pointer; background: #f8fafc;">
                    <td colspan="${colspan}" style="text-align: center; padding: 0.75rem; font-size: 0.75rem; font-weight: 700; color: #64748b;">
                        <i data-lucide="chevrons-down" style="width: 14px; height: 14px; vertical-align: middle; margin-right: 4px; color: var(--cnx-orange);"></i>
                        Role para carregar mais (${restantes} restante${restantes === 1 ? '' : 's'})
                    </td>
                </tr>
            `);
            const novaRow = tbody.querySelector('.scroll-load-more-row');
            if (novaRow) novaRow.addEventListener('click', renderizarProximoLote);
        }

        if (window.lucide) lucide.createIcons();
        if (typeof onBatchRendered === 'function') onBatchRendered(tbody, indiceAtual, dados.length);

        carregando = false;
    }

    if (scrollContainer) {
        scrollContainer._carregarMaisScroll = renderizarProximoLote;

        if (!scrollContainer._scrollInfinitoAtivo) {
            scrollContainer._scrollInfinitoAtivo = true;
            scrollContainer.addEventListener('scroll', () => {
                if (typeof scrollContainer._carregarMaisScroll !== 'function') return;
                const distanciaFim = scrollContainer.scrollHeight - scrollContainer.scrollTop - scrollContainer.clientHeight;
                if (distanciaFim <= 120) {
                    scrollContainer._carregarMaisScroll();
                }
            }, { passive: true });
        }
    }

    renderizarProximoLote();
};

// ================= CONTROLE GLOBAL DE ESTADO "SALVANDO" (BOTÃO SALVAR + CANCELAR) =================
(function setupEstadoSalvandoGlobal() {
    if (!document.getElementById('style-cnx-btn-saving')) {
        const style = document.createElement('style');
        style.id = 'style-cnx-btn-saving';
        style.textContent = `
            .cnx-btn-saving {
                position: relative !important;
                overflow: hidden !important;
                cursor: not-allowed !important;
                opacity: 0.9 !important;
                pointer-events: none !important;
            }
            .cnx-btn-saving::after {
                content: '';
                position: absolute;
                inset: 0;
                background: linear-gradient(
                    110deg,
                    transparent 25%,
                    rgba(255, 255, 255, 0.28) 50%,
                    transparent 75%
                );
                transform: translateX(-100%);
                animation: cnxBtnShimmer 1.2s ease-in-out infinite;
                pointer-events: none;
            }
            .cnx-btn-cancel-locked {
                opacity: 0.45 !important;
                cursor: not-allowed !important;
                pointer-events: none !important;
            }
            @keyframes cnxBtnShimmer {
                to { transform: translateX(100%); }
            }
        `;
        document.head.appendChild(style);
    }

    function ehBotaoSalvar(el) {
        if (!el || el.tagName !== 'BUTTON') return false;
        if (el.classList.contains('btn-save')) return true;
        const id = String(el.id || '').toLowerCase();
        return id.includes('salvar') || id.includes('confirmar');
    }

    function alternarBotoesCancelarRelacionados(btnSalvar, bloquear) {
        const container = btnSalvar.closest('.modal-box') || btnSalvar.closest('form') || btnSalvar.parentElement;
        if (!container) return;

        const seletoresCancelar = '.btn-cancel, .btn-close-modal, button[id*="cancel"], button[id*="fechar"]';
        container.querySelectorAll(seletoresCancelar).forEach(btnCancel => {
            if (btnCancel === btnSalvar) return;

            if (bloquear) {
                if (btnCancel.dataset.cnxLockPrevDisabled === undefined) {
                    btnCancel.dataset.cnxLockPrevDisabled = btnCancel.disabled ? '1' : '0';
                }
                btnCancel.disabled = true;
                btnCancel.classList.add('cnx-btn-cancel-locked');
            } else {
                const estavaDesabilitado = btnCancel.dataset.cnxLockPrevDisabled === '1';
                btnCancel.disabled = estavaDesabilitado;
                btnCancel.classList.remove('cnx-btn-cancel-locked');
                delete btnCancel.dataset.cnxLockPrevDisabled;
            }
        });
    }

    function sincronizarEstadoBotaoSalvar(btn) {
        if (!ehBotaoSalvar(btn)) return;

        if (btn.disabled) {
            btn.classList.add('cnx-btn-saving');
            alternarBotoesCancelarRelacionados(btn, true);

            // Se o módulo injetou <i data-lucide="loader-2">, converte imediatamente para o loader CNX
            if (btn.querySelector('i[data-lucide="loader-2"]') && window.lucide) {
                window.lucide.createIcons();
            } else if (!btn.querySelector('.cnx-loader-dinamico')) {
                // Caso o módulo apenas tenha dado disabled=true sem trocar o ícone, injeta o mini loader
                btn.dataset.cnxOriginalHtml = btn.innerHTML;
                const loaderHtml = typeof window.getCnxLoader === 'function'
                    ? window.getCnxLoader('sm')
                    : '';
                btn.innerHTML = `${loaderHtml} <span>Salvando...</span>`;
            }
        } else {
            btn.classList.remove('cnx-btn-saving');
            alternarBotoesCancelarRelacionados(btn, false);

            if (btn.dataset.cnxOriginalHtml !== undefined) {
                btn.innerHTML = btn.dataset.cnxOriginalHtml;
                delete btn.dataset.cnxOriginalHtml;
                if (window.lucide) window.lucide.createIcons();
            }
        }
    }

    // Observa mudanças no atributo "disabled" em qualquer botão de salvar da aplicação
    const observer = new MutationObserver((mutations) => {
        mutations.forEach(m => {
            if (m.type === 'attributes' && m.attributeName === 'disabled') {
                sincronizarEstadoBotaoSalvar(m.target);
            }
        });
    });

    observer.observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled']
    });

    // Utilitário opcional para usar em botões que ainda não gerenciam btn.disabled
    window.comEstadoSalvando = async function(btnEl, asyncFn, textoCarregando = 'Salvando...') {
        if (!btnEl || typeof asyncFn !== 'function') return;
        if (btnEl.disabled || btnEl.dataset.cnxSavingLock === '1') return;

        const htmlAnterior = btnEl.innerHTML;
        btnEl.dataset.cnxSavingLock = '1';
        btnEl.disabled = true;

        const loaderHtml = typeof window.getCnxLoader === 'function'
            ? window.getCnxLoader('sm')
            : '';
        btnEl.innerHTML = `${loaderHtml} <span>${textoCarregando}</span>`;

        try {
            return await asyncFn();
        } finally {
            delete btnEl.dataset.cnxSavingLock;
            delete btnEl.dataset.cnxOriginalHtml;
            btnEl.innerHTML = htmlAnterior;
            btnEl.disabled = false;
            if (window.lucide) window.lucide.createIcons();
        }
    };
})();

// ================= ANIMAÇÃO DE LOGOUT =================
window.exibirAnimacaoLogout = function(subtitulo = 'Encerrando sua sessão com segurança...') {
    if (!document.getElementById('style-cnx-logout-anim')) {
        const style = document.createElement('style');
        style.id = 'style-cnx-logout-anim';
        style.textContent = `
            #cnx-logout-overlay {
                position: fixed;
                inset: 0;
                z-index: 99999;
                background: radial-gradient(circle at center, rgba(0, 43, 91, 0.92) 0%, rgba(2, 16, 36, 0.97) 100%);
                backdrop-filter: blur(8px);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                opacity: 0;
                transition: opacity 0.28s ease;
                user-select: none;
            }
            #cnx-logout-overlay.show {
                opacity: 1;
            }
            .cnx-logout-stage {
                position: relative;
                width: 96px;
                height: 96px;
                display: flex;
                align-items: center;
                justify-content: center;
                margin-bottom: 18px;
                transform: scale(0.88);
                transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
            }
            #cnx-logout-overlay.show .cnx-logout-stage {
                transform: scale(1);
            }
            .cnx-logout-ring-ext {
                position: absolute;
                inset: 0;
                border-radius: 50%;
                border: 3px solid rgba(255, 255, 255, 0.08);
                border-top-color: var(--cnx-orange);
                border-right-color: var(--cnx-orange);
                animation: cnxSpinCW 0.95s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
            }
            .cnx-logout-ring-int {
                position: absolute;
                inset: 8px;
                border-radius: 50%;
                border: 2.5px solid rgba(255, 255, 255, 0.06);
                border-bottom-color: #38bdf8;
                border-left-color: #38bdf8;
                animation: cnxSpinCCW 0.8s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
            }
            .cnx-logout-logo {
                width: 44px;
                height: 44px;
                object-fit: contain;
                filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.35));
                animation: cnxLogoutPulse 1.4s ease-in-out infinite;
            }
            .cnx-logout-title {
                color: #ffffff;
                font-size: 1.05rem;
                font-weight: 800;
                letter-spacing: 0.3px;
                margin: 0 0 4px 0;
            }
            .cnx-logout-sub {
                color: #cbd5e1;
                font-size: 0.78rem;
                font-weight: 500;
                margin: 0 0 18px 0;
            }
            .cnx-logout-bar {
                width: 180px;
                height: 3px;
                background: rgba(255, 255, 255, 0.12);
                border-radius: 99px;
                overflow: hidden;
            }
            .cnx-logout-bar-fill {
                width: 0%;
                height: 100%;
                background: linear-gradient(90deg, var(--cnx-orange), #fb923c);
                border-radius: 99px;
                animation: cnxLogoutProgress 0.9s cubic-bezier(0.4, 0, 0.2, 1) forwards;
            }
            @keyframes cnxLogoutPulse {
                0%, 100% { transform: scale(0.95); opacity: 0.9; }
                50% { transform: scale(1.04); opacity: 1; }
            }
            @keyframes cnxLogoutProgress {
                from { width: 0%; }
                to { width: 100%; }
            }
        `;
        document.head.appendChild(style);
    }

    const nomeCompleto = document.getElementById('layout-nome-usuario')?.innerText?.trim() || '';
    const primeiroNome = nomeCompleto ? nomeCompleto.split(' ')[0] : '';
    const saudacao = primeiroNome ? `Até logo, ${primeiroNome}!` : 'Até logo!';

    document.getElementById('cnx-logout-overlay')?.remove();

    const overlay = document.createElement('div');
    overlay.id = 'cnx-logout-overlay';
    overlay.innerHTML = `
        <div class="cnx-logout-stage">
            <span class="cnx-logout-ring-ext"></span>
            <span class="cnx-logout-ring-int"></span>
            <img src="../assets/imagens/Logo.png" alt="CNX" class="cnx-logout-logo">
        </div>
        <h3 class="cnx-logout-title">${saudacao}</h3>
        <p class="cnx-logout-sub">${subtitulo}</p>
        <div class="cnx-logout-bar"><div class="cnx-logout-bar-fill"></div></div>
    `;
    document.body.appendChild(overlay);

    requestAnimationFrame(() => overlay.classList.add('show'));
    return overlay;
};

// ================= NAVEGAÇÃO POR TECLADO EM TABELAS (SETAS ↑ / ↓ + ENTER) =================
(function setupNavegacaoTecladoTabelas() {
    if (!document.getElementById('style-cnx-row-selected')) {
        const style = document.createElement('style');
        style.id = 'style-cnx-row-selected';
        style.textContent = `
            .data-table tbody tr.cnx-row-selected,
            .data-table tbody tr.cnx-row-selected:hover {
                background-color: #ffedd5 !important;
                box-shadow: inset 3px 0 0 var(--cnx-orange) !important;
            }
        `;
        document.head.appendChild(style);
    }

    function haOverlayAberto() {
        if (document.querySelector('.dropdown-menu.show')) return true;

        const popup = document.getElementById('global-popup');
        if (popup && popup.classList.contains('show')) return true;

        const hist = document.getElementById('global-historico-modal');
        if (hist && hist.classList.contains('show')) return true;

        const sessao = document.getElementById('modal-sessao-expirando');
        if (sessao && sessao.classList.contains('show')) return true;

        return Array.from(document.querySelectorAll('.modal-overlay')).some(
            m => window.getComputedStyle(m).display !== 'none'
        );
    }

    function obterTbodyAtivo() {
        if (!idAtual || idAtual === 'dashboard') return null;
        const frame = document.getElementById(`janela-${idAtual}`);
        if (!frame) return null;

        const tbodies = Array.from(frame.querySelectorAll('.data-table tbody'));
        return tbodies.find(tb => {
            const rect = tb.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
        }) || null;
    }

    function obterLinhasNavegaveis(tbody) {
        return Array.from(tbody.querySelectorAll('tr')).filter(tr => {
            if (tr.classList.contains('scroll-load-more-row')) return false;
            if (tr.querySelector('td[colspan]')) return false;
            return window.getComputedStyle(tr).display !== 'none';
        });
    }

    function selecionarLinha(tbody, novaLinha) {
        if (!tbody || !novaLinha) return;
        tbody.querySelectorAll('tr.cnx-row-selected').forEach(tr => tr.classList.remove('cnx-row-selected'));
        novaLinha.classList.add('cnx-row-selected');
        novaLinha.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // Seleciona a linha ao clicar com o mouse
    document.addEventListener('click', (e) => {
        const tr = e.target.closest('.data-table tbody tr');
        if (!tr || tr.classList.contains('scroll-load-more-row') || tr.querySelector('td[colspan]')) return;
        const tbody = tr.closest('tbody');
        if (!tbody) return;
        tbody.querySelectorAll('tr.cnx-row-selected').forEach(r => r.classList.remove('cnx-row-selected'));
        tr.classList.add('cnx-row-selected');
    });

    document.addEventListener('keydown', (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
        if (haOverlayAberto()) return;

        const tag = (document.activeElement?.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) {
            return;
        }

        const tbody = obterTbodyAtivo();
        if (!tbody) return;

        const linhas = obterLinhasNavegaveis(tbody);
        if (linhas.length === 0) return;

        const atualIdx = linhas.findIndex(tr => tr.classList.contains('cnx-row-selected'));

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const proxIdx = atualIdx < 0 ? 0 : Math.min(atualIdx + 1, linhas.length - 1);
            selecionarLinha(tbody, linhas[proxIdx]);

            // Se chegou perto do final, tenta carregar o próximo lote do scroll infinito
            const sc = tbody.closest('.table-scroll-wrapper') || tbody.parentElement?.parentElement;
            if (proxIdx >= linhas.length - 3 && sc && typeof sc._carregarMaisScroll === 'function') {
                sc._carregarMaisScroll();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const prevIdx = atualIdx < 0 ? linhas.length - 1 : Math.max(atualIdx - 1, 0);
            selecionarLinha(tbody, linhas[prevIdx]);
        } else if (e.key === 'Enter' && atualIdx >= 0) {
            const trSel = linhas[atualIdx];
            const btnAcao = trSel.querySelector('.btn-ver, .btn-editar, button[title*="Visualizar"]');
            if (btnAcao) {
                e.preventDefault();
                btnAcao.click();
            }
        }
    });
})();

// ================= MOTOR GLOBAL DE ATALHOS (ALT + LETRA), MENU LATERAL, ALTERNADOR RÁPIDO, ABAS E CATÁLOGO =================
(function setupAtalhosTecladoGlobal() {
    if (!document.getElementById('style-cnx-shortcuts')) {
        const style = document.createElement('style');
        style.id = 'style-cnx-shortcuts';
        style.textContent = `
            body.cnx-alt-pressed [data-shortcut] {
                position: relative;
            }
            body.cnx-alt-pressed [data-shortcut]::before {
                content: attr(data-shortcut);
                position: absolute;
                top: -6px;
                right: -6px;
                background: var(--cnx-blue);
                color: #ffffff;
                border: 1.5px solid #ffffff;
                font-size: 0.6rem;
                font-weight: 900;
                text-transform: uppercase;
                line-height: 1;
                padding: 2px 5px;
                border-radius: 4px;
                box-shadow: 0 2px 6px rgba(0,0,0,0.28);
                z-index: 50;
                pointer-events: none;
            }
            .top-header .nav-btn:focus-visible,
            .top-header .btn-logout:focus-visible {
                outline: 2px solid #ffffff !important;
                outline-offset: 2px;
                border-radius: 6px;
            }
            .dropdown-menu a:focus,
            .dropdown-menu a:focus-visible {
                outline: none !important;
                background-color: #fff7ed !important;
                color: var(--cnx-orange) !important;
                box-shadow: inset 3px 0 0 var(--cnx-orange);
            }
            /* Botão minimizar injetado nos cabeçalhos dos modais */
            .cnx-btn-min-modal {
                background: none;
                border: none;
                color: rgba(255, 255, 255, 0.75);
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                transition: background-color 0.15s ease, color 0.15s ease;
            }
            .cnx-btn-min-modal:hover {
                background: rgba(255, 255, 255, 0.14);
                color: #ffffff;
            }
            /* Destaque de foco nas abas ao navegar via Tab */
            .tab-btn:focus-visible,
            .tab-form-btn:focus-visible {
                outline: 2px solid var(--cnx-orange) !important;
                outline-offset: -2px;
                border-radius: 4px;
            }
            /* Menu lateral fixado via Alt + T */
            #sidebar-panel.cnx-sidebar-open {
                transform: translateX(0) !important;
                left: 0 !important;
                opacity: 1 !important;
                visibility: visible !important;
                pointer-events: auto !important;
                box-shadow: 8px 0 28px rgba(15, 23, 42, 0.25) !important;
            }
            #sidebar-panel .sidebar-item .item-info {
                padding: 6px 10px;
                border-radius: 6px;
                transition: background-color 0.15s ease, color 0.15s ease;
            }
            #sidebar-panel .sidebar-item .item-info:focus,
            #sidebar-panel .sidebar-item .item-info:focus-visible {
                outline: none !important;
                background-color: #fff7ed !important;
                color: var(--cnx-orange) !important;
                box-shadow: inset 3px 0 0 var(--cnx-orange);
            }
            /* Painel Flutuante de Alternância Rápida (Alt + ') */
            #cnx-window-switcher {
                position: fixed;
                inset: 0;
                z-index: 19000;
                background: rgba(15, 23, 42, 0.48);
                backdrop-filter: blur(4px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 1.5rem;
            }
            #cnx-window-switcher.show {
                display: flex;
            }
            .cnx-switcher-box {
                background: #0f172a;
                color: #f8fafc;
                border: 1px solid #334155;
                border-radius: 14px;
                padding: 1.15rem 1.25rem;
                width: 100%;
                max-width: 680px;
                box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.55);
            }
            .cnx-switcher-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 0.75rem;
                padding-bottom: 0.6rem;
                border-bottom: 1px solid #1e293b;
                font-size: 0.78rem;
                font-weight: 800;
                color: #cbd5e1;
            }
            .cnx-switcher-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
                gap: 10px;
                padding: 6px 4px;
                max-height: 55vh;
                overflow-y: auto;
            }
            .cnx-switcher-card {
                background: #1e293b;
                border: 2px solid transparent;
                border-radius: 10px;
                padding: 0.9rem 0.75rem;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 8px;
                text-align: center;
                cursor: pointer;
                transition: transform 0.12s ease, border-color 0.12s ease, background 0.12s ease;
                user-select: none;
            }
            .cnx-switcher-card:hover {
                background: #273549;
            }
            .cnx-switcher-card.active {
                background: rgba(242, 101, 34, 0.16);
                border-color: var(--cnx-orange);
                transform: translateY(-2px);
                box-shadow: 0 8px 20px -6px rgba(242, 101, 34, 0.45);
            }
            .cnx-switcher-card .sw-icon {
                width: 38px;
                height: 38px;
                border-radius: 10px;
                background: rgba(255, 255, 255, 0.08);
                color: var(--cnx-orange);
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .cnx-switcher-card.active .sw-icon {
                background: var(--cnx-orange);
                color: #ffffff;
            }
            .cnx-switcher-card .sw-name {
                font-size: 0.76rem;
                font-weight: 700;
                color: #f8fafc;
                line-height: 1.2;
            }
            .cnx-switcher-card .sw-badge {
                font-size: 0.6rem;
                font-weight: 800;
                text-transform: uppercase;
                padding: 2px 6px;
                border-radius: 99px;
                background: rgba(148, 163, 184, 0.16);
                color: #94a3b8;
            }
            .cnx-switcher-card.active .sw-badge {
                background: rgba(255, 255, 255, 0.16);
                color: #fed7aa;
            }
            /* Modal Catálogo de Atalhos */
            #cnx-modal-atalhos {
                position: fixed;
                inset: 0;
                z-index: 19500;
                background: rgba(15, 23, 42, 0.55);
                backdrop-filter: blur(3px);
                display: none;
                align-items: center;
                justify-content: center;
                padding: 1rem;
            }
            #cnx-modal-atalhos.show {
                display: flex;
            }
            .cnx-atalhos-box {
                background: #ffffff;
                border-radius: 12px;
                width: 100%;
                max-width: 800px;
                max-height: 86vh;
                display: flex;
                flex-direction: column;
                box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.35);
                overflow: hidden;
            }
            .cnx-atalhos-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
                gap: 1rem;
                padding: 1.25rem 1.5rem;
                overflow-y: auto;
                background: #f8fafc;
            }
            .cnx-atalhos-card {
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                padding: 0.9rem 1rem;
            }
            .cnx-atalhos-card h4 {
                margin: 0 0 0.65rem 0;
                padding-bottom: 0.45rem;
                border-bottom: 1px solid #f1f5f9;
                font-size: 0.74rem;
                font-weight: 800;
                text-transform: uppercase;
                color: var(--cnx-blue);
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .cnx-atalho-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 6px 0;
                font-size: 0.76rem;
                color: #334155;
                border-bottom: 1px dashed #f1f5f9;
            }
            .cnx-atalho-row:last-child {
                border-bottom: none;
            }
            .cnx-kbd-group {
                display: inline-flex;
                align-items: center;
                justify-content: flex-end;
                gap: 4px;
                flex-shrink: 0;
            }
            .cnx-kbd {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                min-width: 24px;
                padding: 2px 7px;
                border-radius: 5px;
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: 0.68rem;
                font-weight: 800;
                line-height: 1.3;
                white-space: nowrap;
            }
            .cnx-kbd-mod {
                background: var(--cnx-blue);
                color: #ffffff;
                border: 1px solid #001f42;
                box-shadow: 0 2px 0 #001630;
            }
            .cnx-kbd-key {
                background: #fff7ed;
                color: #c2410c;
                border: 1px solid #fdba74;
                box-shadow: 0 2px 0 #fed7aa;
            }
            .cnx-kbd-action {
                background: #f1f5f9;
                color: #334155;
                border: 1px solid #cbd5e1;
                box-shadow: 0 2px 0 #e2e8f0;
            }
            .cnx-kbd-sep {
                font-size: 0.68rem;
                font-weight: 800;
                color: #94a3b8;
                user-select: none;
            }
        `;
        document.head.appendChild(style);
    }

    let switcherAberto = false;
    let switcherItens = [];
    let switcherIdx = 0;

    function visivel(el) {
        if (!el) return false;
        const st = window.getComputedStyle(el);
        return st.display !== 'none' && st.visibility !== 'hidden' && !el.disabled;
    }

    function obterModalTopoAberto() {
        const abertos = Array.from(document.querySelectorAll('.modal-overlay')).filter(
            m => window.getComputedStyle(m).display !== 'none'
        );
        return abertos.length > 0 ? abertos[abertos.length - 1] : null;
    }

    // ================= CATÁLOGO DE ATALHOS =================
    function garantirModalCatalogo() {
        let el = document.getElementById('cnx-modal-atalhos');
        if (!el) {
            document.body.insertAdjacentHTML('beforeend', `
                <div id="cnx-modal-atalhos" role="dialog" aria-label="Catálogo de Atalhos">
                    <div class="cnx-atalhos-box">
                        <div style="background: var(--cnx-blue); padding: 0.95rem 1.4rem; display: flex; align-items: center; justify-content: space-between;">
                            <div style="display: flex; align-items: center; gap: 8px; color: #ffffff; font-weight: 800; font-size: 1rem;">
                                <i data-lucide="keyboard" style="width: 20px; height: 20px; color: var(--cnx-orange);"></i>
                                <span>Catálogo de Atalhos do Sistema</span>
                            </div>
                            <button type="button" id="btn-fechar-catalogo-atalhos" title="Fechar (ESC)" style="background: none; border: none; color: rgba(255,255,255,0.75); cursor: pointer; display: flex;">
                                <i data-lucide="x" style="width: 18px; height: 18px;"></i>
                            </button>
                        </div>

                        <div class="cnx-atalhos-grid">
                            <div class="cnx-atalhos-card">
                                <h4><i data-lucide="menu" style="width:14px; color:var(--cnx-orange);"></i> Menus Principais</h4>
                                <div class="cnx-atalho-row">
                                    <span>Cadastros</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">C</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Movimentações</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">M</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Relatórios</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">R</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Configurações</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">G</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Sair do sistema (fora de modal)</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">S</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Navegar nos itens do menu</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-key">↑ ↓ ← →</kbd><kbd class="cnx-kbd cnx-kbd-key">Enter</kbd></span>
                                </div>
                            </div>

                            <div class="cnx-atalhos-card">
                                <h4><i data-lucide="app-window" style="width:14px; color:var(--cnx-orange);"></i> Janelas e Abas</h4>
                                <div class="cnx-atalho-row">
                                    <span>Alternador rápido de telas</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">'</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Expandir / recolher menu lateral</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">T</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Minimizar janela atual</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">-</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Maximizar / restaurar janela</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">+</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Navegar entre abas da tela</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-key">Tab</kbd><span class="cnx-kbd-sep">/</span><kbd class="cnx-kbd cnx-kbd-mod">Shift</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">Tab</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Fechar modal ou janela ativa</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-key">ESC</kbd></span>
                                </div>
                            </div>

                            <div class="cnx-atalhos-card">
                                <h4><i data-lucide="filter" style="width:14px; color:var(--cnx-orange);"></i> Filtros e Tabelas</h4>
                                <div class="cnx-atalho-row">
                                    <span>Novo registro na tela ativa</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">N</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Focar campo de busca</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">B</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Adicionar filtro</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">D</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Aplicar filtro</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">P</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Limpar todos os filtros</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">L</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Recarregar tabela</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">A</kbd></span>
                                </div>
                            </div>

                            <div class="cnx-atalhos-card">
                                <h4><i data-lucide="sparkles" style="width:14px; color:var(--cnx-orange);"></i> Formulários e Dicas</h4>
                                <div class="cnx-atalho-row">
                                    <span>Salvar formulário aberto</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">S</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Selecionar linha em consultas (lupa)</span>
                                    <span class="cnx-kbd-group"><span class="cnx-kbd cnx-kbd-action">2 Cliques</span></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Exibir badges de atalho na tela</span>
                                    <span class="cnx-kbd-group"><span class="cnx-kbd-sep">Segurar</span><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd></span>
                                </div>
                                <div class="cnx-atalho-row">
                                    <span>Abrir / fechar este catálogo</span>
                                    <span class="cnx-kbd-group"><kbd class="cnx-kbd cnx-kbd-key">F1</kbd><span class="cnx-kbd-sep">ou</span><kbd class="cnx-kbd cnx-kbd-mod">Alt</kbd><span class="cnx-kbd-sep">+</span><kbd class="cnx-kbd cnx-kbd-key">K</kbd></span>
                                </div>
                            </div>
                        </div>

                        <div style="padding: 0.7rem 1.4rem; background: #ffffff; border-top: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; font-size: 0.72rem; color: #64748b;">
                            <span>Dica: segure <strong>Alt</strong> a qualquer momento para visualizar as letras de atalho sobre os botões.</span>
                            <button type="button" id="btn-ok-catalogo-atalhos" style="background: var(--cnx-blue); color: white; border: none; padding: 0.4rem 1rem; border-radius: 6px; font-weight: 700; cursor: pointer;">Entendi</button>
                        </div>
                    </div>
                </div>
            `);
            el = document.getElementById('cnx-modal-atalhos');
            el.addEventListener('click', (ev) => {
                if (ev.target === el) window.fecharCatalogoAtalhos();
            });
            el.querySelector('#btn-fechar-catalogo-atalhos')?.addEventListener('click', window.fecharCatalogoAtalhos);
            el.querySelector('#btn-ok-catalogo-atalhos')?.addEventListener('click', window.fecharCatalogoAtalhos);
            if (window.lucide) lucide.createIcons();
        }
        return el;
    }

    window.abrirCatalogoAtalhos = function() {
        const el = garantirModalCatalogo();
        el.classList.add('show');
    };

    window.fecharCatalogoAtalhos = function() {
        document.getElementById('cnx-modal-atalhos')?.classList.remove('show');
    };

    // Injeta atalhos e hints nos botões globais de filtro e Novo Registro
    function injetarAtalhosGlobaisTela() {
        const mapaFiltros = [
            { seletor: '.window-frame #btn-add-filtro, .window-frame .filter-btn.add', tecla: 'd', hint: 'Adicionar filtro à lista (Alt + D)' },
            { seletor: '.window-frame #btn-aplicar-filtro, .window-frame .filter-btn.apply', tecla: 'p', hint: 'Aplicar filtro na tabela (Alt + P)' },
            { seletor: '.window-frame #btn-limpar-filtros, .window-frame .filter-btn.clear', tecla: 'l', hint: 'Limpar todos os filtros ativos (Alt + L)' }
        ];

        mapaFiltros.forEach(({ seletor, tecla, hint }) => {
            document.querySelectorAll(seletor).forEach(btn => {
                if (btn.dataset.shortcut !== tecla) btn.setAttribute('data-shortcut', tecla);
                if (!btn.getAttribute('title')) btn.setAttribute('title', hint);
            });
        });

        document.querySelectorAll('.window-frame .btn-novo-registro').forEach(btn => {
            if (btn.dataset.shortcut !== 'n') btn.setAttribute('data-shortcut', 'n');
            if (!btn.getAttribute('title')) {
                const rotulo = (btn.innerText || 'Novo Registro').trim().replace(/\s+/g, ' ');
                btn.setAttribute('title', `${rotulo} (Alt + N)`);
            }
        });
    }

    // Injeta o botão de minimizar (mouse) ao lado do "X" nos modais das janelas
    function injetarBotoesMinimizarModais() {
        document.querySelectorAll('.window-frame .modal-overlay .modal-header').forEach(header => {
            if (header.querySelector('.cnx-btn-min-modal')) return;
            const modalOverlay = header.closest('.modal-overlay');
            if (modalOverlay && modalOverlay.id === 'modal-consulta') return;

            const btnClose = header.querySelector('.btn-close-modal');
            if (!btnClose) return;

            const frame = header.closest('.window-frame');
            const rota = frame?.id?.replace(/^janela-/, '');
            if (!rota) return;

            const btnMin = document.createElement('button');
            btnMin.type = 'button';
            btnMin.className = 'cnx-btn-min-modal';
            btnMin.title = 'Minimizar Janela (Alt + -)';
            btnMin.innerHTML = '<i data-lucide="minus" style="width: 18px; height: 18px;"></i>';
            btnMin.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                window.minimizarJanela(rota);
            });

            if (btnClose.parentElement === header) {
                const wrap = document.createElement('div');
                wrap.style.cssText = 'display: flex; align-items: center; gap: 6px;';
                header.insertBefore(wrap, btnClose);
                wrap.appendChild(btnMin);
                wrap.appendChild(btnClose);
            } else {
                btnClose.parentElement.insertBefore(btnMin, btnClose);
            }

            if (window.lucide) lucide.createIcons();
        });
    }

    const modalMinObserver = new MutationObserver(() => {
        injetarBotoesMinimizarModais();
        injetarAtalhosGlobaisTela();
    });
    modalMinObserver.observe(document.body, { childList: true, subtree: true });
    injetarBotoesMinimizarModais();
    injetarAtalhosGlobaisTela();

    function obterMetaTela(rota) {
        if (rota === 'configuracoes') return { id: 'configuracoes', nome: 'Configurações', icone: 'settings' };
        for (const items of Object.values(menuEstrutura)) {
            const achado = items.find(i => i.id === rota);
            if (achado) return achado;
        }
        return { id: rota, nome: rota, icone: 'layout-grid' };
    }

    function fecharSidebarTeclado() {
        sidebarPanel?.classList.remove('cnx-sidebar-open');
    }

    function alternarSidebarTeclado() {
        if (!sidebarPanel) return;
        const vaiAbrir = !sidebarPanel.classList.contains('cnx-sidebar-open');
        if (vaiAbrir) {
            renderizarSidebar();
            sidebarPanel.classList.add('cnx-sidebar-open');
            const primeiro = sidebarPanel.querySelector('.item-info[tabindex="0"]');
            if (primeiro) setTimeout(() => primeiro.focus(), 30);
        } else {
            fecharSidebarTeclado();
        }
    }

    function garantirOverlaySwitcher() {
        let el = document.getElementById('cnx-window-switcher');
        if (!el) {
            document.body.insertAdjacentHTML('beforeend', `
                <div id="cnx-window-switcher" aria-label="Alternar entre telas abertas">
                    <div class="cnx-switcher-box">
                        <div class="cnx-switcher-head">
                            <span>Telas Abertas</span>
                            <span style="font-size: 0.68rem; color: #94a3b8; font-weight: 600;">Alt + ' para avançar · Clique ou solte Alt para abrir</span>
                        </div>
                        <div class="cnx-switcher-grid" id="cnx-switcher-grid"></div>
                    </div>
                </div>
            `);
            el = document.getElementById('cnx-window-switcher');
        }
        return el;
    }

    function renderizarCardsSwitcher() {
        const grid = document.getElementById('cnx-switcher-grid');
        if (!grid) return;

        grid.innerHTML = switcherItens.map((item, idx) => `
            <div class="cnx-switcher-card ${idx === switcherIdx ? 'active' : ''}" data-sw-idx="${idx}" data-sw-rota="${item.id}">
                <div class="sw-icon"><i data-lucide="${item.icone}" style="width: 19px; height: 19px;"></i></div>
                <div class="sw-name">${item.nome}</div>
                <span class="sw-badge">${item.id === idAtual ? 'Atual' : 'Minimizada'}</span>
            </div>
        `).join('');

        if (window.lucide) lucide.createIcons();

        grid.querySelectorAll('.cnx-switcher-card').forEach(card => {
            card.addEventListener('mousedown', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                const rota = card.dataset.swRota;
                fecharSwitcher(false);
                if (rota) navegarPara(rota);
            });
        });

        grid.querySelector('.cnx-switcher-card.active')?.scrollIntoView({ block: 'nearest' });
    }

    function abrirOuAvancarSwitcher(reverso = false) {
        const abertasIds = Object.keys(janelasAbertas);
        if (abertasIds.length === 0) return;

        if (!switcherAberto) {
            const recentes = [...historicoNavegacao].reverse().filter(r => r !== 'dashboard' && janelasAbertas[r]);
            const ordenadas = [...new Set([...recentes, ...abertasIds])];
            switcherItens = ordenadas.map(obterMetaTela);

            const idxAtual = switcherItens.findIndex(item => item.id === idAtual);
            switcherIdx = idxAtual >= 0 ? idxAtual : 0;
            switcherAberto = true;

            fecharSidebarTeclado();
            const overlay = garantirOverlaySwitcher();
            renderizarCardsSwitcher();
            overlay.classList.add('show');
        } else {
            const total = switcherItens.length;
            switcherIdx = reverso
                ? (switcherIdx - 1 + total) % total
                : (switcherIdx + 1) % total;
            renderizarCardsSwitcher();
        }
    }

    function fecharSwitcher(confirmarSelecao = false) {
        if (!switcherAberto) return;
        const escolhida = confirmarSelecao ? switcherItens[switcherIdx]?.id : null;
        switcherAberto = false;
        switcherItens = [];
        document.getElementById('cnx-window-switcher')?.classList.remove('show');
        if (escolhida) navegarPara(escolhida);
    }

    // Fecha o menu lateral se clicar fora dele
    document.addEventListener('click', (e) => {
        if (sidebarPanel?.classList.contains('cnx-sidebar-open') && !sidebarPanel.contains(e.target)) {
            fecharSidebarTeclado();
        }
    });

    // Navegação entre abas com Tab / Shift+Tab / ← / →
    document.addEventListener('keydown', (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key !== 'Tab' && e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;

        const popup = document.getElementById('global-popup');
        if (popup && popup.classList.contains('show')) return;
        if (document.getElementById('cnx-modal-atalhos')?.classList.contains('show')) return;
        if (document.querySelector('.top-header .dropdown-menu.show')) return;
        if (sidebarPanel?.classList.contains('cnx-sidebar-open')) return;

        const modalAtivo = obterModalTopoAberto();
        const janelaAtiva = (idAtual && idAtual !== 'dashboard') ? document.getElementById(`janela-${idAtual}`) : null;
        const contexto = modalAtivo || janelaAtiva;
        if (!contexto) return;

        const abas = Array.from(contexto.querySelectorAll('.tab-btn, .tab-form-btn, [role="tab"]')).filter(visivel);
        if (abas.length < 2) return;

        const focado = document.activeElement;
        const idxFocado = abas.indexOf(focado);
        const tag = (focado?.tagName || '').toUpperCase();
        const emCampo = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || focado?.isContentEditable;

        if (idxFocado >= 0) {
            e.preventDefault();
            e.stopPropagation();
            const voltar = (e.key === 'Tab' && e.shiftKey) || e.key === 'ArrowLeft';
            const prox = voltar
                ? (idxFocado - 1 + abas.length) % abas.length
                : (idxFocado + 1) % abas.length;
            abas[prox].click();
            abas[prox].focus();
            return;
        }

        if (e.key === 'Tab' && !emCampo) {
            const idxAtiva = abas.findIndex(a => a.classList.contains('active'));
            const base = idxAtiva >= 0 ? idxAtiva : 0;
            const prox = e.shiftKey
                ? (base - 1 + abas.length) % abas.length
                : (base + 1) % abas.length;
            e.preventDefault();
            e.stopPropagation();
            abas[prox].click();
            abas[prox].focus();
        }
    }, true);

    // Navegação por teclado dentro do menu lateral aberto via Alt + T
    document.addEventListener('keydown', (e) => {
        if (!sidebarPanel?.classList.contains('cnx-sidebar-open')) return;

        const itens = Array.from(sidebarPanel.querySelectorAll('.item-info[tabindex="0"]'));

        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            fecharSidebarTeclado();
            return;
        }

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (itens.length === 0) return;
            e.preventDefault();
            e.stopPropagation();
            const idxAtual = itens.indexOf(document.activeElement);
            const prox = e.key === 'ArrowDown'
                ? (idxAtual < 0 ? 0 : (idxAtual + 1) % itens.length)
                : (idxAtual <= 0 ? itens.length - 1 : idxAtual - 1);
            itens[prox].focus();
            return;
        }

        if (e.key === 'Enter' && sidebarPanel.contains(document.activeElement)) {
            const itemAtivo = document.activeElement.closest('.item-info');
            if (itemAtivo) {
                e.preventDefault();
                e.stopPropagation();
                fecharSidebarTeclado();
                itemAtivo.click();
            }
            return;
        }

        if (e.key === 'Delete' && sidebarPanel.contains(document.activeElement)) {
            const btnClose = document.activeElement.closest('.sidebar-item')?.querySelector('.btn-close-sidebar');
            if (btnClose) {
                e.preventDefault();
                e.stopPropagation();
                btnClose.click();
                setTimeout(() => {
                    const proximo = sidebarPanel.querySelector('.item-info[tabindex="0"]');
                    if (proximo) proximo.focus();
                }, 20);
            }
        }
    }, true);

    // Navegação por teclado dentro de dropdowns abertos (↑ / ↓ / Enter / Esc / ← / →)
    document.addEventListener('keydown', (e) => {
        const dropdownAberto = document.querySelector('.top-header .dropdown-menu.show');
        if (!dropdownAberto) return;

        const itens = Array.from(dropdownAberto.querySelectorAll('a')).filter(visivel);
        const btnTrigger = dropdownAberto.closest('.has-dropdown')?.querySelector('.nav-btn');

        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            dropdownAberto.classList.remove('show');
            btnTrigger?.focus();
            return;
        }

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (itens.length === 0) return;
            e.preventDefault();
            e.stopPropagation();
            const idxAtual = itens.indexOf(document.activeElement);
            let prox = 0;
            if (e.key === 'ArrowDown') {
                prox = idxAtual < 0 ? 0 : (idxAtual + 1) % itens.length;
            } else {
                prox = idxAtual <= 0 ? itens.length - 1 : idxAtual - 1;
            }
            itens[prox].focus();
            return;
        }

        if (e.key === 'Enter' && dropdownAberto.contains(document.activeElement)) {
            e.preventDefault();
            e.stopPropagation();
            document.activeElement.click();
            return;
        }

        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            const botoesDrop = Array.from(document.querySelectorAll('.top-header .has-dropdown > .nav-btn')).filter(visivel);
            const idxMenu = botoesDrop.indexOf(btnTrigger);
            if (idxMenu >= 0 && botoesDrop.length > 1) {
                e.preventDefault();
                e.stopPropagation();
                const proxMenu = e.key === 'ArrowRight'
                    ? (idxMenu + 1) % botoesDrop.length
                    : (idxMenu - 1 + botoesDrop.length) % botoesDrop.length;
                botoesDrop[proxMenu].click();
            }
        }
    }, true);

    // Atalhos Alt + Letra / Símbolo, F1 e Alternador Rápido (Alt + ')
    document.addEventListener('keydown', (e) => {
        const modalAtalhos = document.getElementById('cnx-modal-atalhos');

        if (e.key === 'F1') {
            e.preventDefault();
            e.stopPropagation();
            if (modalAtalhos?.classList.contains('show')) window.fecharCatalogoAtalhos();
            else window.abrirCatalogoAtalhos();
            return;
        }

        if (e.key === 'Escape' && modalAtalhos?.classList.contains('show')) {
            e.preventDefault();
            e.stopPropagation();
            window.fecharCatalogoAtalhos();
            return;
        }

        if (e.key === 'Escape' && switcherAberto) {
            e.preventDefault();
            e.stopPropagation();
            fecharSwitcher(false);
            return;
        }

        if (e.key === 'Alt') {
            document.body.classList.add('cnx-alt-pressed');
            return;
        }
        if (!e.altKey || e.ctrlKey || e.metaKey) return;

        // Não dispara atalhos se o popup global de confirmação estiver aberto
        const popup = document.getElementById('global-popup');
        if (popup && popup.classList.contains('show')) return;

        // Alternador rápido de telas abertas: Alt + ' (tecla Backquote no ABNT2)
        if (e.code === 'Backquote' || e.key === "'" || e.key === '"') {
            e.preventDefault();
            e.stopPropagation();
            abrirOuAvancarSwitcher(e.shiftKey);
            return;
        }

        let tecla = String(e.key || '').toLowerCase();
        if (!tecla || tecla.length !== 1) return;

        // Catálogo de atalhos: Alt + K
        if (tecla === 'k') {
            e.preventDefault();
            e.stopPropagation();
            if (modalAtalhos?.classList.contains('show')) window.fecharCatalogoAtalhos();
            else window.abrirCatalogoAtalhos();
            return;
        }

        // Expandir/recolher menu lateral: Alt + T
        if (tecla === 't') {
            e.preventDefault();
            e.stopPropagation();
            alternarSidebarTeclado();
            return;
        }

        // Permite acionar Maximizar com Alt + = (sem precisar segurar Shift)
        if (tecla === '=') tecla = '+';

        // Minimizar (Alt + -) e Maximizar (Alt + +) funcionam mesmo com modais abertos
        if ((tecla === '-' || tecla === '+') && idAtual && idAtual !== 'dashboard') {
            e.preventDefault();
            e.stopPropagation();
            if (tecla === '-') window.minimizarJanela(idAtual);
            else window.toggleMaximizar(idAtual);
            return;
        }

        const modalAtivo = obterModalTopoAberto();
        const janelaAtiva = (idAtual && idAtual !== 'dashboard') ? document.getElementById(`janela-${idAtual}`) : null;

        // 1. Procura por [data-shortcut] na hierarquia: Modal -> Janela -> Cabeçalho -> Rodapé
        const contextos = modalAtivo
            ? [modalAtivo]
            : [janelaAtiva, document.querySelector('.top-header'), document.querySelector('.bottom-footer')].filter(Boolean);

        for (const ctx of contextos) {
            const alvo = ctx.querySelector(`[data-shortcut="${tecla}"]`);
            if (visivel(alvo)) {
                e.preventDefault();
                alvo.click();
                return;
            }
        }

        // 2. Fallbacks padrão para ações internas dos módulos
        if (modalAtivo) {
            if (tecla === 's') {
                const btnSalvar = modalAtivo.querySelector('.btn-save, button[id*="salvar"], button[id*="confirmar"]');
                if (visivel(btnSalvar)) { e.preventDefault(); btnSalvar.click(); }
            }
            return;
        }

        if (janelaAtiva) {
            if (tecla === 'n') {
                const btnNovo = janelaAtiva.querySelector('.btn-novo-registro');
                if (visivel(btnNovo)) { e.preventDefault(); btnNovo.click(); return; }
            }
            if (tecla === 'b') {
                const inpBusca = janelaAtiva.querySelector('#filtro-valor-texto, .filter-input');
                if (visivel(inpBusca)) { e.preventDefault(); inpBusca.focus(); inpBusca.select?.(); return; }
            }
            if (tecla === 'a') {
                const btnRef = janelaAtiva.querySelector('#btn-refresh-grid, button[id*="refresh"]');
                if (visivel(btnRef)) { e.preventDefault(); btnRef.click(); return; }
            }
        }
    }, true);

    window.addEventListener('keyup', (e) => {
        if (e.key === 'Alt') {
            document.body.classList.remove('cnx-alt-pressed');
            if (switcherAberto) fecharSwitcher(true);
        }
    });
    window.addEventListener('blur', () => {
        document.body.classList.remove('cnx-alt-pressed');
        if (switcherAberto) fecharSwitcher(false);
    });
})();

// ================= SELEÇÃO POR DUPLO CLIQUE NA LINHA INTEIRA (MODAIS DE CONSULTA / LUPA) =================
(function setupCliqueLinhaConsultaGlobal() {
    if (!document.getElementById('style-cnx-consulta-row')) {
        const style = document.createElement('style');
        style.id = 'style-cnx-consulta-row';
        style.textContent = `
            .modal-overlay[id*="consulta"] tbody tr:has(button:not(:disabled)),
            .modal-overlay[id*="busca"] tbody tr:has(button:not(:disabled)),
            .modal-overlay[id*="seletor"] tbody tr:has(button:not(:disabled)) {
                cursor: pointer;
                user-select: none;
                transition: background-color 0.15s ease;
            }
            .modal-overlay[id*="consulta"] tbody tr:has(button:not(:disabled)):hover,
            .modal-overlay[id*="busca"] tbody tr:has(button:not(:disabled)):hover,
            .modal-overlay[id*="seletor"] tbody tr:has(button:not(:disabled)):hover {
                background-color: #fff7ed !important;
            }
        `;
        document.head.appendChild(style);
    }

    function obterBotaoSelecaoLinha(tr) {
        if (!tr) return null;
        const modal = tr.closest('.modal-overlay');
        if (!modal || window.getComputedStyle(modal).display === 'none') return null;

        const idModal = String(modal.id || '').toLowerCase();
        const ehModalConsulta = idModal.includes('consulta') || idModal.includes('busca') || idModal.includes('seletor');

        const btn = tr.querySelector(
            'button[onclick*="selecionar"], button[onclick*="adicionar"], button[title*="Selecionar"], button[title*="Adicionar"]'
        ) || (ehModalConsulta ? tr.querySelector('button:not(:disabled)') : null);

        return (btn && !btn.disabled) ? btn : null;
    }

    // Aplica o hint global automaticamente ao passar o mouse sobre linhas selecionáveis
    document.addEventListener('mouseover', (e) => {
        const tr = e.target.closest('.modal-overlay tbody tr');
        if (!tr || tr.dataset.cnxDblclickHint === '1') return;

        if (obterBotaoSelecaoLinha(tr)) {
            if (!tr.getAttribute('title')) {
                tr.setAttribute('title', 'Clique duas vezes para selecionar');
            }
            tr.dataset.cnxDblclickHint = '1';
        }
    });

    // Dispara a seleção com 2 cliques em qualquer área da linha
    document.addEventListener('dblclick', (e) => {
        if (e.target.closest('button, a, input, select, textarea, label')) return;

        const tr = e.target.closest('.modal-overlay tbody tr');
        const btnSelecionar = obterBotaoSelecaoLinha(tr);

        if (btnSelecionar) {
            e.preventDefault();
            btnSelecionar.click();
        }
    });
})();

// ================= MOTOR GLOBAL DE TEMA (CLARO / ESCURO POR USUÁRIO) =================
(function setupTemaGlobalPorUsuario() {
    if (!document.getElementById('style-cnx-dark-mode')) {
        const style = document.createElement('style');
        style.id = 'style-cnx-dark-mode';
        style.textContent = `
            body.dark-mode {
                background-color: #0b1220 !important;
                color: #e2e8f0 !important;
            }

            /* ================= JANELAS, CONTAINERS E CABEÇALHOS DE MÓDULO ================= */
            body.dark-mode .window-frame,
            body.dark-mode .modulo-container,
            body.dark-mode .modulo-header,
            body.dark-mode .dashboard-container {
                background-color: #0f172a !important;
                color: #e2e8f0 !important;
                border-color: #1e293b !important;
            }
            body.dark-mode .modulo-header h2,
            body.dark-mode .modulo-container h3,
            body.dark-mode .modulo-container h4,
            body.dark-mode .form-group label {
                color: #f1f5f9 !important;
            }
            body.dark-mode .modulo-header p,
            body.dark-mode .tabela-info-bar,
            body.dark-mode .filters-label {
                color: #94a3b8 !important;
            }

            /* ================= BARRA DE FILTROS, INPUTS E TAGS ================= */
            body.dark-mode .filter-bar,
            body.dark-mode .active-filters-area {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .input-with-checkbox,
            body.dark-mode .filter-select,
            body.dark-mode .filter-input,
            body.dark-mode .input-standard,
            body.dark-mode select,
            body.dark-mode textarea,
            body.dark-mode input[type="text"],
            body.dark-mode input[type="email"],
            body.dark-mode input[type="password"],
            body.dark-mode input[type="number"],
            body.dark-mode input[type="date"] {
                background-color: #0f172a !important;
                color: #f1f5f9 !important;
                border-color: #334155 !important;
            }
            body.dark-mode input::placeholder,
            body.dark-mode textarea::placeholder {
                color: #64748b !important;
            }
            body.dark-mode .filter-btn.add {
                background-color: rgba(242, 101, 34, 0.14) !important;
                color: #fdba74 !important;
                border-color: rgba(242, 101, 34, 0.45) !important;
            }
            body.dark-mode .filter-btn.add:hover {
                background-color: rgba(242, 101, 34, 0.24) !important;
            }
            body.dark-mode .filter-btn.apply {
                background-color: rgba(22, 163, 74, 0.16) !important;
                color: #86efac !important;
                border-color: rgba(34, 197, 94, 0.45) !important;
            }
            body.dark-mode .filter-btn.apply:hover {
                background-color: rgba(22, 163, 74, 0.26) !important;
            }
            body.dark-mode .filter-btn.clear,
            body.dark-mode .btn-cancel {
                background-color: #1e293b !important;
                color: #cbd5e1 !important;
                border-color: #475569 !important;
            }
            body.dark-mode .filter-btn.clear:hover,
            body.dark-mode .btn-cancel:hover {
                background-color: #334155 !important;
                color: #ffffff !important;
            }
            body.dark-mode .tags-container > div,
            body.dark-mode .tags-dropdown-content > div,
            body.dark-mode .btn-more-tags {
                background-color: #0f172a !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .tags-container strong,
            body.dark-mode .tags-dropdown-content strong {
                color: #93c5fd !important;
            }
            body.dark-mode .tags-dropdown-header {
                background-color: #1e293b !important;
                color: #f1f5f9 !important;
                border-bottom-color: #334155 !important;
            }

            /* ================= TABELAS E AÇÕES ================= */
            body.dark-mode .table-container,
            body.dark-mode .table-scroll-wrapper {
                background-color: #0f172a !important;
                border-color: #334155 !important;
            }
            body.dark-mode .table-scroll-wrapper thead th,
            body.dark-mode .modal-box thead th {
                background-color: #1e293b !important;
                color: #e2e8f0 !important;
                border-bottom-color: #334155 !important;
                box-shadow: 0 1px 0 #334155 !important;
            }
            body.dark-mode .data-table,
            body.dark-mode table {
                background-color: #0f172a !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .data-table tbody tr,
            body.dark-mode .table-scroll-wrapper tbody tr {
                border-bottom-color: #1e293b !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .data-table tbody tr:hover,
            body.dark-mode .table-scroll-wrapper tbody tr:hover {
                background-color: rgba(242, 101, 34, 0.14) !important;
            }
            body.dark-mode .data-table tbody tr.cnx-row-selected,
            body.dark-mode .data-table tbody tr.cnx-row-selected:hover {
                background-color: rgba(242, 101, 34, 0.22) !important;
                box-shadow: inset 3px 0 0 var(--cnx-orange) !important;
            }
            body.dark-mode .data-table td,
            body.dark-mode .table-scroll-wrapper td {
                color: #e2e8f0;
            }
            body.dark-mode .data-table td[style*="cnx-blue"],
            body.dark-mode .table-scroll-wrapper td[style*="cnx-blue"] {
                color: #93c5fd !important;
            }
            body.dark-mode .data-table tbody button[style*="cnx-blue"],
            body.dark-mode .table-scroll-wrapper tbody button[style*="cnx-blue"],
            body.dark-mode .modal-overlay tbody button[style*="cnx-blue"],
            body.dark-mode .data-table tbody .btn-ver,
            body.dark-mode .data-table tbody .btn-hist,
            body.dark-mode .data-table tbody .btn-historico,
            body.dark-mode .data-table tbody .btn-editar {
                color: #93c5fd !important;
            }
            body.dark-mode .data-table tbody button[style*="cnx-blue"]:hover,
            body.dark-mode .table-scroll-wrapper tbody button[style*="cnx-blue"]:hover,
            body.dark-mode .modal-overlay tbody button[style*="cnx-blue"]:hover,
            body.dark-mode .data-table tbody .btn-ver:hover,
            body.dark-mode .data-table tbody .btn-hist:hover,
            body.dark-mode .data-table tbody .btn-historico:hover,
            body.dark-mode .data-table tbody .btn-editar:hover {
                color: var(--cnx-orange) !important;
            }
            body.dark-mode .data-table tbody .btn-status[data-ativo="true"] {
                color: #4ade80 !important;
            }
            body.dark-mode .data-table tbody .btn-status[data-ativo="false"] {
                color: #64748b !important;
            }
            body.dark-mode .scroll-load-more-row {
                background-color: #1e293b !important;
            }

            /* ================= MODAIS, ABAS, CONSULTAS E PAINÉIS INTERNOS ================= */
            body.dark-mode .modal-box,
            body.dark-mode .modal-content-scroll,
            body.dark-mode .cnx-atalhos-box {
                background-color: #0f172a !important;
                color: #e2e8f0 !important;
                border: 1px solid #334155;
            }
            body.dark-mode .modal-overlay .modal-header,
            body.dark-mode .modal-box > div:has(.tab-btn),
            body.dark-mode .modal-box > div:has(.tab-form-btn) {
                background-color: #1e293b !important;
                border-bottom-color: #334155 !important;
                color: #f8fafc !important;
            }
            body.dark-mode .modal-overlay .modal-header h3,
            body.dark-mode .modal-overlay .modal-header span,
            body.dark-mode .modal-overlay .modal-header .btn-close-modal {
                color: #f8fafc !important;
            }
            body.dark-mode .tab-btn,
            body.dark-mode .tab-form-btn {
                color: #94a3b8 !important;
            }
            body.dark-mode .tab-btn.active,
            body.dark-mode .tab-form-btn.active {
                color: #ffffff !important;
            }
            body.dark-mode .modal-box div[style*="background: #f8fafc"],
            body.dark-mode .modal-box div[style*="background:#f8fafc"],
            body.dark-mode .modal-box div[style*="background: white"],
            body.dark-mode .modal-box div[style*="background:white"] {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .modal-box button[style*="background: white"],
            body.dark-mode .modal-box button[style*="background:white"] {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .modal-box button[style*="background: white"]:hover,
            body.dark-mode .modal-box button[style*="background:white"]:hover {
                background-color: #334155 !important;
                color: #ffffff !important;
            }
            body.dark-mode .modal-box [style*="background: #fff7ed"],
            body.dark-mode .modal-box [style*="background:#fff7ed"] {
                background-color: rgba(242, 101, 34, 0.16) !important;
                border-color: var(--cnx-orange) !important;
                color: #fdba74 !important;
            }
            body.dark-mode .modal-content-scroll div[style*="border-bottom: 1px solid #e2e8f0"] {
                border-bottom-color: #334155 !important;
            }
            body.dark-mode .modal-content-scroll hr {
                border-top-color: #334155 !important;
            }
            body.dark-mode .modal-box span[style*="cnx-blue"],
            body.dark-mode .modal-box label[style*="cnx-blue"],
            body.dark-mode .modal-box td[style*="cnx-blue"],
            body.dark-mode .modal-box td span[style*="cnx-blue"],
            body.dark-mode .modal-box td strong[style*="cnx-blue"],
            body.dark-mode .modal-box td div[style*="cnx-blue"],
            body.dark-mode #lbl-user-solicitante {
                color: #93c5fd !important;
            }
            body.dark-mode .modal-footer,
            body.dark-mode .cnx-atalhos-grid {
                background-color: #1e293b !important;
                border-top-color: #334155 !important;
            }

            /* Linha selecionada / hover nos Modais de Consulta (Lupa) */
            body.dark-mode .modal-overlay[id*="consulta"] tbody tr:has(button:not(:disabled)):hover,
            body.dark-mode .modal-overlay[id*="busca"] tbody tr:has(button:not(:disabled)):hover,
            body.dark-mode .modal-overlay[id*="seletor"] tbody tr:has(button:not(:disabled)):hover {
                background-color: rgba(242, 101, 34, 0.22) !important;
                color: #ffffff !important;
            }

            /* Aba 4 de Requisições (Expedição / Faturamento) */
            body.dark-mode .modal-content-scroll div[style*="#faf5ff"] {
                background-color: rgba(126, 34, 206, 0.14) !important;
                border-color: rgba(192, 132, 252, 0.35) !important;
            }
            body.dark-mode .modal-content-scroll div[style*="#faf5ff"] h4 {
                color: #d8b4fe !important;
            }
            body.dark-mode .modal-content-scroll div[style*="#faf5ff"] label {
                color: #e9d5ff !important;
            }

            /* Aba 3 de Empréstimos (Painel de Devolução) */
            body.dark-mode #painel-devolucao,
            body.dark-mode .modal-content-scroll div[style*="#ecfdf5"] {
                background-color: rgba(22, 163, 74, 0.14) !important;
                border-color: rgba(74, 222, 128, 0.35) !important;
            }
            body.dark-mode #painel-devolucao h4,
            body.dark-mode #painel-devolucao label,
            body.dark-mode .modal-content-scroll div[style*="#ecfdf5"] h4,
            body.dark-mode .modal-content-scroll div[style*="#ecfdf5"] label {
                color: #86efac !important;
            }

            /* Ajuste de Estoque: Tabela de Equipamentos e Cards de Almoxarifados Pendentes */
            body.dark-mode #janela-ajuste_estoque .modal-box tbody td {
                background-color: transparent !important;
                border-color: #1e293b !important;
            }
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="background: #fff" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="background:#fff" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="background-color: #fff" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="background-color:#fff" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="background: white" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="background:white" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="background-color: white" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="background-color:white" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="255, 255, 255"] {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="#fff7ed" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="#ffedd5" i] {
                background-color: rgba(242, 101, 34, 0.18) !important;
                border-color: var(--cnx-orange) !important;
                color: #fdba74 !important;
            }
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="border-color: var(--cnx-orange)" i],
            body.dark-mode #janela-ajuste_estoque .modal-box [style*="solid var(--cnx-orange)" i] {
                background-color: rgba(242, 101, 34, 0.14) !important;
                border-color: var(--cnx-orange) !important;
            }

            /* ================= USUÁRIOS E CONFIGURAÇÕES ================= */
            body.dark-mode #avatar-preview-container {
                background-color: #0f172a !important;
                border-color: #475569 !important;
            }
            body.dark-mode #container-tabela-vinculos,
            body.dark-mode #container-permissoes {
                background-color: #0f172a !important;
                border-color: #334155 !important;
            }
            body.dark-mode #tabela-vinculos-body tr {
                border-bottom-color: #1e293b !important;
            }
            body.dark-mode #tabela-permissoes-body tr[style*="background: #f1f5f9"] {
                background-color: #1e293b !important;
                border-bottom-color: #334155 !important;
            }
            body.dark-mode #tabela-permissoes-body tr[style*="background: white"] {
                background-color: #0f172a !important;
                border-bottom-color: #1e293b !important;
            }
            body.dark-mode #tabela-permissoes-body td[style*="cnx-blue"] {
                color: #93c5fd !important;
            }
            body.dark-mode #tabela-permissoes-body td[style*="background: #f8fafc"] {
                background-color: #162033 !important;
            }
            body.dark-mode #tabela-permissoes-body label[style*="background: #f8fafc"] {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .cnx-tema-card {
                background-color: #1e293b !important;
                border-color: #334155 !important;
            }
            body.dark-mode .cnx-tema-btn {
                background-color: #0f172a !important;
                border-color: #334155 !important;
                color: #cbd5e1 !important;
            }
            body.dark-mode .cnx-tema-btn.active {
                background-color: rgba(242, 101, 34, 0.16) !important;
                border-color: var(--cnx-orange) !important;
                color: #ffffff !important;
            }

            /* ================= CATÁLOGO DE ATALHOS ================= */
            body.dark-mode .cnx-atalhos-card {
                background-color: #0f172a !important;
                border-color: #334155 !important;
            }
            body.dark-mode .cnx-atalhos-card h4 {
                color: #f8fafc !important;
                border-bottom-color: #1e293b !important;
            }
            body.dark-mode .cnx-atalho-row {
                color: #cbd5e1 !important;
                border-bottom-color: #1e293b !important;
            }

            /* ================= POP-UPS GLOBAIS E HISTÓRICO ================= */
            body.dark-mode .custom-popup-box {
                background-color: #0f172a !important;
                color: #e2e8f0 !important;
                border: 1px solid #334155 !important;
            }
            body.dark-mode #popup-title,
            body.dark-mode #modal-sessao-expirando h3 {
                color: #f8fafc !important;
            }
            body.dark-mode #popup-message,
            body.dark-mode #modal-sessao-expirando p {
                color: #cbd5e1 !important;
            }
            body.dark-mode #global-popup .popup-btn.cancel,
            body.dark-mode #modal-sessao-expirando .popup-btn.cancel {
                background-color: #1e293b !important;
                color: #e2e8f0 !important;
                border: 1px solid #475569 !important;
            }
            body.dark-mode #global-historico-modal .historico-modal-box,
            body.dark-mode #global-historico-modal .modal-box,
            body.dark-mode #historico-content {
                background-color: #0f172a !important;
                color: #e2e8f0 !important;
                border-color: #334155 !important;
            }
            body.dark-mode #historico-content .timeline::before {
                background-color: #334155 !important;
            }
            body.dark-mode #historico-content .timeline-content {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode #historico-content .timeline-user,
            body.dark-mode #historico-content .timeline-header span {
                color: #94a3b8 !important;
            }
            body.dark-mode #historico-content .timeline-details {
                border-top-color: #334155 !important;
            }
            body.dark-mode #historico-content .timeline-details > div[style*="background: white"] {
                background-color: #0f172a !important;
                border-color: #334155 !important;
            }
            body.dark-mode #historico-content .timeline-details div[style*="background: #f8fafc"] {
                background-color: #162033 !important;
                color: #93c5fd !important;
                border-bottom-color: #334155 !important;
            }
            body.dark-mode #historico-content .timeline-details div[style*="background: #fef2f2"] {
                background-color: rgba(239, 68, 68, 0.14) !important;
                color: #fca5a5 !important;
                border-color: rgba(239, 68, 68, 0.3) !important;
            }
            body.dark-mode #historico-content .timeline-details div[style*="background: #ecfdf5"] {
                background-color: rgba(16, 185, 129, 0.14) !important;
                color: #6ee7b7 !important;
                border-color: rgba(16, 185, 129, 0.3) !important;
            }

            /* ================= DROPDOWNS, MENU LATERAL, RODAPÉ E PENDÊNCIAS ================= */
            body.dark-mode .dropdown-menu,
            body.dark-mode .tags-dropdown,
            body.dark-mode #sidebar-panel,
            body.dark-mode .bottom-footer {
                background-color: #0f172a !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .dropdown-menu hr,
            body.dark-mode .dropdown-menu .dropdown-divider {
                border-color: #1e293b !important;
                background-color: #1e293b !important;
            }
            body.dark-mode .dropdown-menu a {
                border-color: #1e293b !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode .dropdown-menu a:hover {
                background-color: #1e293b !important;
                color: var(--cnx-orange) !important;
            }
            body.dark-mode #sidebar-panel .sidebar-item .item-info {
                color: #e2e8f0 !important;
            }
            #sidebar-panel .btn-close-all-sidebar:hover {
                color: #ef4444 !important;
                background-color: rgba(239, 68, 68, 0.1) !important;
            }
            body.dark-mode #sidebar-panel .btn-close-all-sidebar {
                color: #94a3b8 !important;
            }
            body.dark-mode #sidebar-panel .btn-close-all-sidebar:hover {
                color: #f87171 !important;
                background-color: rgba(239, 68, 68, 0.18) !important;
            }
            body.dark-mode .bottom-footer .user-name {
                color: #f8fafc !important;
            }
            body.dark-mode .bottom-footer .user-role-divider {
                color: #94a3b8 !important;
            }
            body.dark-mode .btn-filtro-almox {
                background-color: #1e293b !important;
                border-color: #475569 !important;
                color: #f1f5f9 !important;
            }
            body.dark-mode .btn-filtro-almox:hover {
                border-color: var(--cnx-orange) !important;
            }
            body.dark-mode #menu-filtro-almox .filtro-header {
                background-color: #1e293b !important;
                border-bottom-color: #334155 !important;
            }
            body.dark-mode #menu-filtro-almox .filtro-header label {
                color: #f1f5f9 !important;
            }
            body.dark-mode #menu-filtro-almox .filtro-lista {
                background-color: #0f172a !important;
            }
            body.dark-mode #menu-filtro-almox .filtro-lista label {
                color: #e2e8f0 !important;
            }
            body.dark-mode #menu-filtro-almox .filtro-lista label:hover {
                background-color: #1e293b !important;
            }

            /* Painel de Pendências / Notificações (Tela Inicial) */
            body.dark-mode #painel-pendencias-home {
                background-color: #0f172a !important;
                border-color: #334155 !important;
                box-shadow: 0 18px 36px rgba(0, 0, 0, 0.55) !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-topo {
                background-color: #1e293b !important;
                border-bottom-color: #334155 !important;
                color: #f8fafc !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-titulo {
                color: #f8fafc !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-refresh {
                background-color: #0f172a !important;
                border-color: #334155 !important;
                color: #cbd5e1 !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-refresh:hover {
                border-color: var(--cnx-orange) !important;
                color: #ffffff !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-sub {
                color: #93c5fd !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-item {
                background-color: #1e293b !important;
                border-color: #334155 !important;
                color: #e2e8f0 !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-item:hover {
                background-color: rgba(242, 101, 34, 0.14) !important;
                border-color: var(--cnx-orange) !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-item-topo {
                color: #f8fafc !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-item-sub,
            body.dark-mode #painel-pendencias-home .painel-pend-loading {
                color: #94a3b8 !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-badge.laranja {
                background-color: rgba(242, 101, 34, 0.2) !important;
                color: #fdba74 !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-badge.azul {
                background-color: rgba(56, 189, 248, 0.18) !important;
                color: #7dd3fc !important;
            }
            body.dark-mode #painel-pendencias-home .painel-pend-badge.vermelho {
                background-color: rgba(239, 68, 68, 0.2) !important;
                color: #fca5a5 !important;
            }
        `;
        document.head.appendChild(style);
    }

    function normalizarTema(tema) {
        return tema === 'dark' ? 'dark' : 'light';
    }

    window.aplicarTemaSistema = function(tema, userId = null) {
        const temaFinal = normalizarTema(tema);
        document.body.classList.toggle('dark-mode', temaFinal === 'dark');
        window.temaAtualSistema = temaFinal;

        if (userId) {
            localStorage.setItem(`cnx_tema_${userId}`, temaFinal);
        }

        document.dispatchEvent(new CustomEvent('cnxTemaAlterado', { detail: { tema: temaFinal } }));
    };

    window.carregarTemaUsuario = async function() {
        try {
            if (!window.db?.auth) return;
            const { data: { session } } = await window.db.auth.getSession();
            if (!session?.user?.id) return;

            const uid = session.user.id;

            // Aplica cache local do usuário imediatamente para evitar piscada
            const cacheLocal = localStorage.getItem(`cnx_tema_${uid}`);
            if (cacheLocal) {
                window.aplicarTemaSistema(cacheLocal);
            }

            // Sincroniza com o valor salvo no banco de dados
            const { data, error } = await window.db
                .from('usuarios')
                .select('tema')
                .eq('id', uid)
                .single();

            if (!error && data?.tema) {
                window.aplicarTemaSistema(data.tema, uid);
            } else if (!cacheLocal) {
                window.aplicarTemaSistema('light', uid);
            }
        } catch (err) {
            console.warn('Não foi possível carregar o tema do usuário:', err);
        }
    };

    window.salvarTemaUsuario = async function(novoTema) {
        const temaFinal = normalizarTema(novoTema);
        try {
            const { data: { session } } = await window.db.auth.getSession();
            if (!session?.user?.id) {
                window.aplicarTemaSistema(temaFinal);
                return false;
            }

            const uid = session.user.id;
            window.aplicarTemaSistema(temaFinal, uid);

            const { error } = await window.db
                .from('usuarios')
                .update({ tema: temaFinal })
                .eq('id', uid);

            if (error) throw error;
            return true;
        } catch (err) {
            console.error('Erro ao salvar tema do usuário:', err);
            if (window.appAlert) {
                window.appAlert('Erro', 'Não foi possível salvar a preferência de tema no seu perfil.', 'error');
            }
            return false;
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.carregarTemaUsuario());
    } else {
        window.carregarTemaUsuario();
    }
})();

// ================= HELPER GLOBAL: CONFIRMAR E SALVAR SEM "PISCAR" O FORMULÁRIO =================
window.confirmarESalvarModal = async function(modalEl, {
    titulo = 'Confirmar Gravação',
    mensagem = 'Deseja salvar as alterações realizadas?',
    tipo = 'info',
    textoConfirmar = 'Confirmar',
    textoCancelar = 'Cancelar',
    onSalvar
} = {}) {
    if (typeof onSalvar !== 'function') return false;

    const conf = await window.appConfirm(titulo, mensagem, tipo, textoConfirmar, textoCancelar);
    if (!conf) return false;

    const popupEl = document.getElementById('global-popup');
    const zPopup = popupEl ? (parseInt(window.getComputedStyle(popupEl).zIndex, 10) || 10000) : 10000;

    // Mantém o fundo protegido com loader entre o fechamento do formulário e a exibição do alerta
    document.getElementById('cnx-saving-shield')?.remove();
    const shield = document.createElement('div');
    shield.id = 'cnx-saving-shield';
    shield.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: ${zPopup - 1};
        background: rgba(15, 23, 42, 0.55);
        backdrop-filter: blur(3px);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        opacity: 1;
        transition: opacity 0.18s ease;
    `;
    const loaderHtml = typeof window.getCnxLoader === 'function' ? window.getCnxLoader('lg') : '';
    shield.innerHTML = `
        <div id="cnx-saving-shield-box" style="display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 1.1rem 1.6rem; border-radius: 12px; background: rgba(15, 23, 42, 0.88); border: 1px solid rgba(255, 255, 255, 0.12); color: #f8fafc; box-shadow: 0 15px 30px rgba(0, 0, 0, 0.35);">
            ${loaderHtml}
            <span style="font-size: 0.8rem; font-weight: 700; letter-spacing: 0.3px;">Salvando alterações...</span>
        </div>
    `;
    document.body.appendChild(shield);

    const displayAnterior = modalEl ? (modalEl.style.display || 'flex') : null;
    if (modalEl) modalEl.style.display = 'none';

    let salvou = false;
    try {
        await onSalvar();
        salvou = true;
        return true;
    } catch (err) {
        if (modalEl && displayAnterior) modalEl.style.display = displayAnterior;
        console.error('Erro ao salvar registro:', err);
        window.appAlert('Erro de Gravação', err?.message || 'Não foi possível salvar os dados.', 'error', 4000);
        return false;
    } finally {
        if (!salvou) {
            shield.remove();
        } else {
            const box = document.getElementById('cnx-saving-shield-box');
            if (box) box.style.display = 'none';
            setTimeout(() => {
                shield.style.opacity = '0';
                setTimeout(() => shield.remove(), 190);
            }, 160);
        }
    }
};