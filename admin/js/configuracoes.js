// js/configuracoes.js
(async function initModuloConfiguracoes() {
    console.log("Módulo Configurações carregado.");
    lucide.createIcons();

    const moduloContent = document.querySelector('#janela-configuracoes .modulo-container');
    if (!moduloContent) return;

    if (!document.getElementById('custom-prompt-modal')) {
        document.body.insertAdjacentHTML('beforeend', `
            <div class="modal-overlay" id="custom-prompt-modal" style="display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.6); backdrop-filter: blur(2px); z-index: 10500; align-items: center; justify-content: center; padding: 1rem;">
                <div class="modal-box" style="background: white; border-radius: 8px; width: 100%; max-width: 450px; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.2); overflow: hidden;">
                    <div style="background: var(--cnx-blue); padding: 1rem 1.5rem; color: white; font-weight: 800; font-size: 1rem; display: flex; align-items: center; gap: 8px;">
                        <i data-lucide="message-square" style="color: var(--cnx-orange); width: 20px;"></i> <span id="custom-prompt-title">Informação Necessária</span>
                    </div>
                    <div style="padding: 1.5rem;">
                        <label id="custom-prompt-msg" style="font-size: 0.85rem; font-weight: 600; color: #334155; margin-bottom: 10px; display: block; line-height: 1.4;"></label>
                        <input type="text" id="custom-prompt-input" class="input-standard" style="width: 100%; padding: 0.75rem; border: 1px solid #cbd5e1; border-radius: 6px; font-weight: 600;">
                    </div>
                    <div style="padding: 1rem 1.5rem; background: #f8fafc; border-top: 1px solid #e2e8f0; display: flex; justify-content: flex-end; gap: 10px;">
                        <button id="custom-prompt-btn-cancel" style="background: white; border: 1px solid #cbd5e1; padding: 0.5rem 1rem; border-radius: 6px; font-weight: 700; cursor: pointer; color: #64748b;">Cancelar</button>
                        <button id="custom-prompt-btn-ok" style="background: var(--cnx-blue); color: white; border: none; padding: 0.5rem 1.5rem; border-radius: 6px; font-weight: 700; cursor: pointer;">Confirmar</button>
                    </div>
                </div>
            </div>
        `);
        lucide.createIcons();
    }

    if (!document.getElementById('aud-smart-tooltip')) {
        document.body.insertAdjacentHTML('beforeend', `
            <div id="aud-smart-tooltip" style="display: none; position: fixed; z-index: 12000; max-width: 480px; background: #0f172a; color: #f8fafc; padding: 0.75rem 1rem; border-radius: 8px; box-shadow: 0 15px 30px -5px rgba(0,0,0,0.35); font-size: 0.74rem; line-height: 1.45; pointer-events: none; border: 1px solid #334155;"></div>
        `);
    }

    function abrirPromptPersonalizado(title, message, placeholder = '', forceUpper = false) {
        return new Promise((resolve) => {
            const modal = document.getElementById('custom-prompt-modal');
            const input = document.getElementById('custom-prompt-input');
            document.getElementById('custom-prompt-title').innerText = title;
            document.getElementById('custom-prompt-msg').innerHTML = message;
            input.value = '';
            input.placeholder = placeholder;
            if (forceUpper) input.classList.add('input-upper');
            else input.classList.remove('input-upper');

            modal.style.display = 'flex';
            setTimeout(() => input.focus(), 80);

            const btnOk = document.getElementById('custom-prompt-btn-ok');
            const btnCancel = document.getElementById('custom-prompt-btn-cancel');

            const fechar = (val) => {
                modal.style.display = 'none';
                btnOk.onclick = null;
                btnCancel.onclick = null;
                input.onkeydown = null;
                resolve(val);
            };

            btnOk.onclick = () => fechar(input.value);
            btnCancel.onclick = () => fechar(null);
            input.onkeydown = (e) => {
                if (e.key === 'Enter') fechar(input.value);
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(null); }
            };
        });
    }

    let usuarioLogadoId = null;
    let nomeUsuarioLogado = '';
    let isAdmin = false;
    let isGestor = false;

    // Estado da Aba Minha Conta (para validar alterações antes de salvar)
    let contaEstadoOriginal = { tempoSessao: '', tema: 'light' };
    let contaTemaSelecionado = 'light';
    let contaAvatarArquivoPendente = null;
    let senhaLiberadaParaEdicao = false;

    let cargosCache = [];
    let cargoSelecionadoId = null;
    let historicoBackups = { completo: null, tabelas: {} };

    // Estado Auditoria
    let logsAuditoriaBrutos = [];
    let logsAuditoriaFiltrados = [];
    let audFiltrosAtivos = [];
    let audCache = {
        almoxarifados: {},
        usuarios: {},
        produtos: {},
        cargos: {},
        requisicoes: {},
        emprestimos: {},
        ajustes: {}
    };

    const fmtCodLocal = (cod) => {
        if (typeof window.fmtCod === 'function') return window.fmtCod(cod);
        if (cod === null || cod === undefined || cod === '') return '-';
        const str = String(cod).trim();
        return /^\d+$/.test(str) ? str.padStart(6, '0') : str;
    };

    // Estado Backup / Importação
    let tabelaParaImportar = null;
    const TABELAS_BACKUP = [
        { id: 'produtos', nome: 'Produtos', icone: 'box' },
        { id: 'almoxarifados', nome: 'Almoxarifados', icone: 'warehouse' },
        { id: 'usuarios', nome: 'Usuários', icone: 'users' },
        { id: 'cargos', nome: 'Cargos', icone: 'shield' },
        { id: 'usuario_almoxarifados', nome: 'Vínculos Usuário x Almox.', icone: 'link' },
        { id: 'requisicoes', nome: 'Requisições', icone: 'truck' },
        { id: 'requisicao_itens', nome: 'Itens de Requisições', icone: 'list' },
        { id: 'requisicao_divergencias', nome: 'Divergências de Req.', icone: 'alert-circle' },
        { id: 'emprestimos', nome: 'Empréstimos', icone: 'wrench' },
        { id: 'emprestimo_itens', nome: 'Itens de Empréstimos', icone: 'list-checks' },
        { id: 'ajustes_estoque', nome: 'Ajustes de Estoque', icone: 'layers' },
        { id: 'coletas_mac', nome: 'Coletas de MAC', icone: 'cpu' },
        { id: 'configuracoes_sistema', nome: 'Configurações do Sistema', icone: 'settings' },
        { id: 'logs_auditoria', nome: 'Logs de Auditoria', icone: 'activity' }
    ];

    // ================= ABAS =================
    const tabBtns = moduloContent.querySelectorAll('.cfg-tab-btn');
    const tabContents = moduloContent.querySelectorAll('.cfg-tab-content');
    const tabsWrapper = moduloContent.querySelector('#cfg-tabs-wrapper');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            tabBtns.forEach(b => {
                b.classList.remove('active');
                b.style.borderBottomColor = 'transparent';
                b.style.color = '#64748b';
                b.style.fontWeight = '700';
            });
            tabContents.forEach(c => c.style.display = 'none');

            const target = e.currentTarget;
            const targetId = target.dataset.target;
            target.classList.add('active');
            target.style.borderBottomColor = 'var(--cnx-orange)';
            target.style.color = 'var(--cnx-blue)';
            target.style.fontWeight = '800';

            const isAuditoria = targetId === 'cfg-tab-auditoria';
            moduloContent.querySelector(`#${targetId}`).style.display = isAuditoria ? 'flex' : 'block';
            if (tabsWrapper) {
                tabsWrapper.style.overflowY = isAuditoria ? 'hidden' : 'auto';
                tabsWrapper.style.paddingRight = isAuditoria ? '0' : '4px';
            }

            // Carrega / recarrega os dados apenas da aba acessada
            if (targetId === 'cfg-tab-cargos') {
                carregarCargos();
            } else if (targetId === 'cfg-tab-auditoria') {
                if (audSelUsuario && audSelUsuario.options.length <= 1) {
                    carregarUsuariosAuditoria();
                }
                carregarLogsAuditoria();
            } else if (targetId === 'cfg-tab-backup') {
                renderizarGridBackup();
            } else if (targetId === 'cfg-tab-sobre') {
                carregarEstatisticasSupabase();
            }
        });
    });

    // ================= CARGA INICIAL =================
    async function carregarInicial() {
        try {
            const { data: { session } } = await window.db.auth.getSession();
            if (!session) return;
            usuarioLogadoId = session.user.id;

            const { data: user } = await window.db
                .from('usuarios')
                .select('nome_completo, email, avatar_url, tempo_sessao_minutos, tema, cargos(nome)')
                .eq('id', usuarioLogadoId)
                .single();

            nomeUsuarioLogado = user?.nome_completo || '';
            const cargoUpper = user?.cargos?.nome?.toUpperCase() || '';
            isAdmin = cargoUpper === 'ADMINISTRADOR' || window.isAdminSistema;
            isGestor = isAdmin || cargoUpper.includes('SUPERVISOR');

            const pode = (mod, acao) => {
                if (typeof window.temPermissao === 'function') {
                    return window.temPermissao(mod, acao);
                }
                return isAdmin;
            };

            const mapaAbas = {
                'cfg-tab-conta': pode('cfg_conta', 'view') || pode('cfg_conta', 'edit') || true,
                'cfg-tab-regras': pode('cfg_regras', 'view'),
                'cfg-tab-buckets': pode('cfg_buckets', 'view'),
                'cfg-tab-cargos': pode('cfg_cargos', 'view'),
                'cfg-tab-auditoria': pode('cfg_auditoria', 'view'),
                'cfg-tab-backup': pode('cfg_backup', 'view') || pode('cfg_backup', 'create'),
                'cfg-tab-sobre': true
            };

            moduloContent.querySelectorAll('.cfg-tab-btn').forEach(btn => {
                const alvo = btn.dataset.target;
                if (mapaAbas[alvo] === false) btn.style.display = 'none';
            });

            if (!pode('cfg_conta', 'edit')) {
                const btnAv = moduloContent.querySelector('#btn-cfg-upload-avatar');
                const btnSalvarConta = moduloContent.querySelector('#btn-cfg-salvar-conta');
                if (btnAv) btnAv.style.display = 'none';
                if (btnSalvarConta) btnSalvarConta.style.display = 'none';
            }
            if (!pode('cfg_regras', 'edit')) {
                const btnRg = moduloContent.querySelector('#btn-cfg-salvar-regras');
                if (btnRg) btnRg.style.display = 'none';
            }
            if (!pode('cfg_buckets', 'edit')) {
                const btnSb = moduloContent.querySelector('#btn-cfg-salvar-buckets');
                if (btnSb) btnSb.style.display = 'none';
            }
            if (!pode('cfg_buckets', 'delete')) {
                const btnLb = moduloContent.querySelector('#btn-cfg-limpar-buckets');
                if (btnLb) btnLb.style.display = 'none';
            }
            if (!pode('cfg_auditoria', 'export')) {
                const btnAr = moduloContent.querySelector('#btn-aud-gerar-rel');
                if (btnAr) btnAr.style.display = 'none';
            }
            if (!pode('cfg_sobre', 'edit')) {
                const inLk = moduloContent.querySelector('#cfg-sobre-link');
                const btnLk = moduloContent.querySelector('#btn-cfg-salvar-link');
                if (inLk) inLk.readOnly = true;
                if (btnLk) btnLk.style.display = 'none';
            }

            // Minha Conta
            moduloContent.querySelector('#cfg-conta-nome').innerText = user?.nome_completo || '-';
            moduloContent.querySelector('#cfg-conta-email').innerText = user?.email || session.user.email || '-';
            if (user?.avatar_url) {
                moduloContent.querySelector('#cfg-avatar-preview').innerHTML = `<img src="${user.avatar_url}" data-url-salva="${user.avatar_url}" style="width:100%; height:100%; object-fit:cover;">`;
            }

            const tempoInicial = user?.tempo_sessao_minutos ? String(user.tempo_sessao_minutos) : '';
            const temaInicial = user?.tema === 'dark' ? 'dark' : (window.temaAtualSistema || 'light');

            const inTempoConta = moduloContent.querySelector('#cfg-conta-tempo-sessao');
            if (inTempoConta) inTempoConta.value = tempoInicial;

            contaEstadoOriginal = { tempoSessao: tempoInicial, tema: temaInicial };
            contaTemaSelecionado = temaInicial;
            contaAvatarArquivoPendente = null;

            moduloContent.querySelector('#cfg-sobre-link').value = `${window.location.origin}/`;

            initSeletorTemaConfiguracoes();

            await carregarConfiguracoesSistema();
            carregarVersaoApp();
            sincronizarSnapshotsConfiguracoes();
        } catch (err) {
            console.error('Erro ao inicializar Configurações:', err);
        }
    }

    function initSeletorTemaConfiguracoes() {
        const botoesTema = moduloContent.querySelectorAll('.cnx-tema-btn');
        if (!botoesTema.length) return;

        const atualizarEstadoVisual = (temaAtivo) => {
            botoesTema.forEach(btn => {
                const ativo = btn.dataset.tema === temaAtivo;
                btn.classList.toggle('active', ativo);
                if (ativo) {
                    btn.style.borderColor = 'var(--cnx-orange)';
                    btn.style.background = '#fff7ed';
                    btn.style.color = 'var(--cnx-blue)';
                } else {
                    btn.style.borderColor = '#cbd5e1';
                    btn.style.background = 'white';
                    btn.style.color = '#334155';
                }
            });
        };

        atualizarEstadoVisual(contaTemaSelecionado);

        botoesTema.forEach(btn => {
            btn.addEventListener('click', () => {
                contaTemaSelecionado = btn.dataset.tema === 'dark' ? 'dark' : 'light';
                atualizarEstadoVisual(contaTemaSelecionado);
                window.aplicarTemaSistema?.(contaTemaSelecionado);
            });
        });

        if (window.lucide) lucide.createIcons();
    }

    // ================= ABA 1: MINHA CONTA =================
    const inAvatarFile = moduloContent.querySelector('#cfg-input-avatar');
    const btnUploadAvatar = moduloContent.querySelector('#btn-cfg-upload-avatar');

    // ================= VISUALIZAÇÃO AMPLIADA DO AVATAR (LIGHTBOX) =================
    const avatarPreviewEl = moduloContent.querySelector('#cfg-avatar-preview');

    function abrirAvatarAmpliado(src) {
        if (!src) return;

        if (!document.getElementById('style-cfg-avatar-lightbox')) {
            const style = document.createElement('style');
            style.id = 'style-cfg-avatar-lightbox';
            style.textContent = `
                #cfg-avatar-lightbox {
                    position: fixed;
                    inset: 0;
                    z-index: 12500;
                    background: rgba(15, 23, 42, 0.78);
                    backdrop-filter: blur(4px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    opacity: 0;
                    pointer-events: none;
                    transition: opacity 0.22s ease;
                }
                #cfg-avatar-lightbox.show {
                    opacity: 1;
                    pointer-events: auto;
                }
                #cfg-avatar-lightbox .cfg-lightbox-card {
                    position: relative;
                    transform: scale(0.75);
                    transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
                }
                #cfg-avatar-lightbox.show .cfg-lightbox-card {
                    transform: scale(1);
                }
                #cfg-avatar-lightbox img {
                    width: min(340px, 85vw);
                    height: min(340px, 85vw);
                    object-fit: cover;
                    border-radius: 50%;
                    border: 4px solid #ffffff;
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.55);
                    display: block;
                    background: #f8fafc;
                }
                #cfg-avatar-lightbox .cfg-lightbox-close {
                    position: absolute;
                    top: 6px;
                    right: 6px;
                    width: 34px;
                    height: 34px;
                    border-radius: 50%;
                    border: 2px solid #ffffff;
                    background: var(--cnx-blue);
                    color: #ffffff;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
                }
            `;
            document.head.appendChild(style);
        }

        let overlay = document.getElementById('cfg-avatar-lightbox');
        if (!overlay) {
            document.body.insertAdjacentHTML('beforeend', `
                <div id="cfg-avatar-lightbox">
                    <div class="cfg-lightbox-card">
                        <img id="cfg-avatar-lightbox-img" src="" alt="Foto de Perfil">
                        <button type="button" class="cfg-lightbox-close" title="Fechar">
                            <i data-lucide="x" style="width: 18px; height: 18px;"></i>
                        </button>
                    </div>
                </div>
            `);
            overlay = document.getElementById('cfg-avatar-lightbox');
            lucide.createIcons();

            const fechar = () => overlay.classList.remove('show');

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay || e.target.closest('.cfg-lightbox-close')) {
                    fechar();
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && overlay.classList.contains('show')) {
                    e.preventDefault();
                    e.stopPropagation();
                    fechar();
                }
            }, true);
        }

        overlay.querySelector('#cfg-avatar-lightbox-img').src = src;
        requestAnimationFrame(() => overlay.classList.add('show'));
    }

    if (avatarPreviewEl) {
        avatarPreviewEl.style.cursor = 'pointer';
        avatarPreviewEl.title = 'Clique para ampliar a foto';
        avatarPreviewEl.addEventListener('click', () => {
            const img = avatarPreviewEl.querySelector('img');
            if (img && img.src) {
                abrirAvatarAmpliado(img.src);
            }
        });
    }

    // Toggle Mostrar/Ocultar Senha
    moduloContent.querySelectorAll('.btn-toggle-senha').forEach(btn => {
        btn.addEventListener('click', () => {
            const input = moduloContent.querySelector(`#${btn.dataset.target}`);
            if (!input) return;
            const isPass = input.type === 'password';
            input.type = isPass ? 'text' : 'password';
            btn.innerHTML = `<i data-lucide="${isPass ? 'eye' : 'eye-off'}" style="width: 16px; height: 16px;"></i>`;
            btn.style.color = isPass ? 'var(--cnx-orange)' : '#94a3b8';
            lucide.createIcons();
        });
    });

    btnUploadAvatar?.addEventListener('click', () => inAvatarFile?.click());
    inAvatarFile?.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        contaAvatarArquivoPendente = file;
        const previewUrl = URL.createObjectURL(file);
        moduloContent.querySelector('#cfg-avatar-preview').innerHTML = `<img src="${previewUrl}" style="width:100%; height:100%; object-fit:cover;">`;

        const lblPendente = moduloContent.querySelector('#cfg-avatar-pendente-lbl');
        if (lblPendente) {
            lblPendente.innerText = `Nova foto selecionada: ${file.name}`;
            lblPendente.style.display = 'block';
        }
    });

    function atualizarIndicadorMatchSenha() {
        const elMatch = moduloContent.querySelector('#cfg-status-match-senha');
        const s1 = moduloContent.querySelector('#cfg-nova-senha')?.value || '';
        const s2 = moduloContent.querySelector('#cfg-confirma-senha')?.value || '';
        if (!elMatch) return;

        if (!s1 && !s2) {
            elMatch.style.display = 'none';
            elMatch.innerHTML = '';
            return;
        }

        const coincidem = s1 === s2;
        elMatch.style.display = 'inline-flex';
        elMatch.setAttribute('title', coincidem ? 'As senhas coincidem' : 'As senhas não coincidem');
        elMatch.innerHTML = coincidem
            ? `<i data-lucide="check" style="width: 16px; height: 16px; color: #16a34a;"></i>`
            : `<i data-lucide="x" style="width: 16px; height: 16px; color: #ef4444;"></i>`;
        if (window.lucide) lucide.createIcons();
    }

    function resetarEstadoSenhaConta() {
        senhaLiberadaParaEdicao = false;
        const inS1 = moduloContent.querySelector('#cfg-nova-senha');
        const inS2 = moduloContent.querySelector('#cfg-confirma-senha');
        const btnHab = moduloContent.querySelector('#btn-cfg-habilitar-senha');

        [inS1, inS2].forEach(inp => {
            if (!inp) return;
            inp.value = '';
            inp.disabled = true;
            inp.style.opacity = '0.65';
            inp.style.cursor = 'not-allowed';
        });
        if (inS1) inS1.placeholder = 'Clique em Alterar Senha';
        if (btnHab) btnHab.style.borderColor = '#cbd5e1';
        atualizarIndicadorMatchSenha();
    }

    moduloContent.querySelector('#btn-cfg-habilitar-senha')?.addEventListener('click', () => {
        senhaLiberadaParaEdicao = true;
        const inS1 = moduloContent.querySelector('#cfg-nova-senha');
        const inS2 = moduloContent.querySelector('#cfg-confirma-senha');
        const btnHab = moduloContent.querySelector('#btn-cfg-habilitar-senha');

        [inS1, inS2].forEach(inp => {
            if (!inp) return;
            inp.value = '';
            inp.disabled = false;
            inp.style.opacity = '1';
            inp.style.cursor = 'text';
        });
        if (inS1) {
            inS1.placeholder = 'Mínimo 6 caracteres';
            inS1.focus();
        }
        if (btnHab) btnHab.style.borderColor = 'var(--cnx-orange)';
        atualizarIndicadorMatchSenha();
    });

    moduloContent.querySelector('#cfg-nova-senha')?.addEventListener('input', atualizarIndicadorMatchSenha);
    moduloContent.querySelector('#cfg-confirma-senha')?.addEventListener('input', atualizarIndicadorMatchSenha);

    moduloContent.querySelector('#btn-cfg-salvar-conta')?.addEventListener('click', async () => {
        
        const btnSalvarConta = moduloContent.querySelector('#btn-cfg-salvar-conta');
        const s1 = moduloContent.querySelector('#cfg-nova-senha')?.value || '';
        const s2 = moduloContent.querySelector('#cfg-confirma-senha')?.value || '';
        const rawTempo = moduloContent.querySelector('#cfg-conta-tempo-sessao')?.value.trim() || '';

        const mudouAvatar = Boolean(contaAvatarArquivoPendente);
        const mudouSenha = senhaLiberadaParaEdicao && Boolean(s1 || s2);
        const mudouTempo = rawTempo !== contaEstadoOriginal.tempoSessao;
        const mudouTema = contaTemaSelecionado !== contaEstadoOriginal.tema;

        if (!mudouAvatar && !mudouSenha && !mudouTempo && !mudouTema) {
            window.appAlert('Atenção', 'Nenhuma alteração foi realizada na sua conta.', 'info');
            return;
        }

        if (mudouSenha) {
            if (s1.length < 6) {
                window.appAlert('Atenção', 'A nova senha deve ter pelo menos 6 caracteres.', 'warning');
                return;
            }
            if (s1 !== s2) {
                window.appAlert('Atenção', 'As senhas digitadas não coincidem.', 'warning');
                return;
            }
        }

        let minutos = null;
        if (mudouTempo && rawTempo !== '') {
            minutos = parseInt(rawTempo, 10);
            if (isNaN(minutos) || minutos < 1 || minutos > 480) {
                window.appAlert('Atenção', 'Informe um tempo de sessão entre 1 e 480 minutos, ou deixe em branco para usar o padrão.', 'warning');
                return;
            }
        }

        const itensAlterados = [];
        if (mudouAvatar) itensAlterados.push('Foto de Perfil');
        if (mudouSenha) itensAlterados.push('Senha de Acesso');
        if (mudouTempo) itensAlterados.push('Tempo de Sessão Ativa');
        if (mudouTema) itensAlterados.push(`Aparência (${contaTemaSelecionado === 'dark' ? 'Escuro' : 'Claro'})`);

        const conf = await window.appConfirm(
            'Salvar Alterações da Conta',
            `Deseja confirmar as alterações em: <strong>${itensAlterados.join(', ')}</strong>?`,
            'info'
        );
        if (!conf) return;

        if (btnSalvarConta) btnSalvarConta.disabled = true;

        try {
            const payloadUsuario = {};
            let novaAvatarUrl = null;

            if (mudouAvatar) {
                const ext = contaAvatarArquivoPendente.name.split('.').pop();
                const filename = `avatar_${usuarioLogadoId}_${Date.now()}.${ext}`;
                const { error: upErr } = await window.db.storage.from('avatar_usuario').upload(filename, contaAvatarArquivoPendente);
                if (upErr) throw upErr;

                novaAvatarUrl = window.db.storage.from('avatar_usuario').getPublicUrl(filename).data.publicUrl;
                payloadUsuario.avatar_url = novaAvatarUrl;
            }

            if (mudouTempo) {
                payloadUsuario.tempo_sessao_minutos = minutos;
            }

            if (mudouTema) {
                payloadUsuario.tema = contaTemaSelecionado;
            }

            if (Object.keys(payloadUsuario).length > 0) {
                const { error: dbErr } = await window.db
                    .from('usuarios')
                    .update(payloadUsuario)
                    .eq('id', usuarioLogadoId);
                if (dbErr) throw dbErr;
            }

            if (mudouSenha) {
                const { error: passErr } = await window.db.auth.updateUser({ password: s1 });
                if (passErr) throw passErr;
                resetarEstadoSenhaConta();
            }

            if (mudouAvatar && novaAvatarUrl) {
                moduloContent.querySelector('#cfg-avatar-preview').innerHTML = `<img src="${novaAvatarUrl}" style="width:100%; height:100%; object-fit:cover;">`;
                const footerAvatar = document.getElementById('layout-avatar');
                if (footerAvatar) footerAvatar.innerHTML = `<img src="${novaAvatarUrl}" alt="Avatar">`;
                contaAvatarArquivoPendente = null;
                inAvatarFile.value = '';
                const lblPendente = moduloContent.querySelector('#cfg-avatar-pendente-lbl');
                if (lblPendente) lblPendente.style.display = 'none';
            }

            if (mudouTempo) {
                contaEstadoOriginal.tempoSessao = rawTempo;
                if (typeof window.atualizarMonitorSessao === 'function') {
                    await window.atualizarMonitorSessao();
                }
            }

            if (mudouTema) {
                contaEstadoOriginal.tema = contaTemaSelecionado;
                window.aplicarTemaSistema?.(contaTemaSelecionado, usuarioLogadoId);
            }

            window.appAlert('Sucesso', 'Alterações da conta salvas com sucesso!', 'success');
        } catch (err) {
            console.error('Erro ao salvar alterações da conta:', err);
            window.appAlert('Erro', err?.message || 'Não foi possível salvar as alterações da conta.', 'error');
        } finally {
            if (btnSalvarConta) btnSalvarConta.disabled = false;
        }
    });

    // ================= CONFIGURACOES_SISTEMA (REGRAS, BUCKETS, SOBRE) =================

    async function carregarConfiguracoesSistema() {
        const { data, error } = await window.db.from('configuracoes_sistema').select('*');
        if (error || !data) return;

        const mapa = {};
        data.forEach(row => { mapa[row.chave] = row.valor; });

        if (mapa.regras) {
            const tempoPadrao = mapa.regras.tempo_sessao_minutos ?? 15;
            moduloContent.querySelector('#cfg-regra-prazo').value = mapa.regras.prazo_devolucao_dias ?? 7;
            moduloContent.querySelector('#cfg-regra-tempo-sessao').value = tempoPadrao;
            moduloContent.querySelector('#cfg-regra-anexo-req').checked = !!mapa.regras.exigir_anexo_req;
            moduloContent.querySelector('#cfg-regra-anexo-emp').checked = !!mapa.regras.exigir_anexo_emp;

            const lblPadrao = moduloContent.querySelector('#cfg-lbl-sessao-padrao');
            if (lblPadrao) lblPadrao.innerText = `${tempoPadrao} min`;
        }
        if (mapa.buckets) {
            moduloContent.querySelector('#cfg-bucket-req').value = String(mapa.buckets['requisicoes-assinaturas'] ?? 90);
            moduloContent.querySelector('#cfg-bucket-emp').value = String(mapa.buckets['emprestimos-assinaturas'] ?? 90);
        }
        if (mapa.sobre && mapa.sobre.link_app) {
            moduloContent.querySelector('#cfg-sobre-link').value = mapa.sobre.link_app;
        }
        if (mapa.backup_historico && typeof mapa.backup_historico === 'object') {
            historicoBackups = {
                completo: mapa.backup_historico.completo || null,
                tabelas: mapa.backup_historico.tabelas || {}
            };
        }
        atualizarLabelUltimoBackupCompleto();
    }

    async function carregarVersaoApp() {
        const elVersao = moduloContent.querySelector('#cfg-sobre-versao');
        const elData = moduloContent.querySelector('#cfg-sobre-data-versao');
        try {
            const res = await fetch(`../version.json?v=${Date.now()}`);
            if (!res.ok) return;
            const info = await res.json();
            if (elVersao && info.versao) elVersao.innerText = info.versao;
            if (elData && info.data) elData.innerText = info.data;
        } catch {
            // Mantém os valores padrão do HTML se version.json ainda não existir
        }
    }

    async function salvarConfigChave(chave, valor) {
        const { error } = await window.db
            .from('configuracoes_sistema')
            .upsert({ chave, valor, atualizado_em: new Date().toISOString() });
        if (error) throw error;
    }

    moduloContent.querySelector('#btn-cfg-salvar-regras').addEventListener('click', async () => {
        const tempoSessao = parseInt(moduloContent.querySelector('#cfg-regra-tempo-sessao').value, 10);
        if (isNaN(tempoSessao) || tempoSessao < 1 || tempoSessao > 480) {
            window.appAlert('Atenção', 'O tempo padrão de sessão deve ser entre 1 e 480 minutos.', 'warning');
            return;
        }

        try {
            await salvarConfigChave('regras', {
                prazo_devolucao_dias: parseInt(moduloContent.querySelector('#cfg-regra-prazo').value) || 7,
                tempo_sessao_minutos: tempoSessao,
                exigir_anexo_req: moduloContent.querySelector('#cfg-regra-anexo-req').checked,
                exigir_anexo_emp: moduloContent.querySelector('#cfg-regra-anexo-emp').checked
            });

            const lblPadrao = moduloContent.querySelector('#cfg-lbl-sessao-padrao');
            if (lblPadrao) lblPadrao.innerText = `${tempoSessao} min`;

            if (typeof window.atualizarMonitorSessao === 'function') {
                await window.atualizarMonitorSessao();
            }

            regrasEstadoOriginal = capturarEstadoRegras();
            window.appAlert('Sucesso', 'Regras operacionais salvas!', 'success');
        } catch (err) {
            window.appAlert('Erro', 'Falha ao salvar regras.', 'error');
        }
    });

    moduloContent.querySelector('#btn-cfg-salvar-buckets').addEventListener('click', async () => {
        try {
            await salvarConfigChave('buckets', {
                'requisicoes-assinaturas': parseInt(moduloContent.querySelector('#cfg-bucket-req').value) || 0,
                'emprestimos-assinaturas': parseInt(moduloContent.querySelector('#cfg-bucket-emp').value) || 0
            });
            bucketsEstadoOriginal = capturarEstadoBuckets();
            window.appAlert('Sucesso', 'Política de retenção salva!', 'success');
        } catch (err) {
            window.appAlert('Erro', 'Falha ao salvar política de buckets.', 'error');
        }
    });

    moduloContent.querySelector('#btn-cfg-limpar-buckets').addEventListener('click', async () => {
        const diasReq = parseInt(moduloContent.querySelector('#cfg-bucket-req').value) || 0;
        const diasEmp = parseInt(moduloContent.querySelector('#cfg-bucket-emp').value) || 0;

        const conf = await window.appConfirm(
            'Executar Limpeza de Buckets',
            'Arquivos mais antigos que o prazo configurado serão removidos permanentemente do Storage (exceto avatares). Deseja continuar?',
            'danger'
        );
        if (!conf) return;

        const bucketsAlvo = [
            { nome: 'requisicoes-assinaturas', dias: diasReq },
            { nome: 'emprestimos-assinaturas', dias: diasEmp }
        ];

        let totalRemovidos = 0;
        try {
            for (const b of bucketsAlvo) {
                if (b.dias <= 0) continue;
                const limite = Date.now() - (b.dias * 24 * 60 * 60 * 1000);
                const { data: arquivos } = await window.db.storage.from(b.nome).list('', { limit: 1000 });
                if (!arquivos || arquivos.length === 0) continue;

                const expirados = arquivos
                    .filter(f => f.created_at && new Date(f.created_at).getTime() < limite)
                    .map(f => f.name);

                if (expirados.length > 0) {
                    const { error } = await window.db.storage.from(b.nome).remove(expirados);
                    if (!error) totalRemovidos += expirados.length;
                }
            }
            window.appAlert('Limpeza Concluída', `${totalRemovidos} arquivo(s) expirado(s) removido(s).`, 'success');
        } catch (err) {
            console.error(err);
            window.appAlert('Erro', 'Falha durante a limpeza dos buckets.', 'error');
        }
    });

    // ================= ABA 4: GESTÃO DE CARGOS =================
    async function carregarCargos() {
        const { data } = await window.db.from('cargos').select('*').order('nome');
        cargosCache = data || [];
        renderizarListaCargos();
    }

    function renderizarListaCargos() {
        const container = moduloContent.querySelector('#cfg-lista-cargos');
        if (cargosCache.length === 0) {
            container.innerHTML = `<div style="padding:1rem; text-align:center; color:#94a3b8; font-size:0.75rem;">Nenhum cargo.</div>`;
            return;
        }
        container.innerHTML = cargosCache.map(c => {
            const ativo = String(c.id) === String(cargoSelecionadoId);
            return `
                <button class="btn-sel-cargo" data-id="${c.id}" style="text-align:left; padding:0.75rem 1rem; border:none; border-bottom:1px solid #f1f5f9; background:${ativo ? '#fff7ed' : 'white'}; color:${ativo ? 'var(--cnx-orange)' : 'var(--cnx-blue)'}; font-weight:${ativo ? '800' : '600'}; font-size:0.78rem; cursor:pointer;">
                    ${c.nome}
                </button>
            `;
        }).join('');

        container.querySelectorAll('.btn-sel-cargo').forEach(btn => {
            btn.addEventListener('click', () => selecionarCargo(btn.dataset.id));
        });
    }

    function selecionarCargo(id) {
        cargoSelecionadoId = id;
        const cargo = cargosCache.find(c => String(c.id) === String(id));
        if (!cargo) return;

        renderizarListaCargos();
        moduloContent.querySelector('#cfg-cargo-vazio').style.display = 'none';
        moduloContent.querySelector('#cfg-cargo-editor').style.display = 'block';
        moduloContent.querySelector('#cfg-cargo-nome').value = cargo.nome || '';

        const estruturaBase = typeof menuEstrutura !== 'undefined' ? menuEstrutura : {};
        const estruturaCompleta = {
            ...estruturaBase,
            'Aplicativo Mobile': [
                {
                    id: 'mobile',
                    nome: 'Acesso e Módulos Mobile',
                    icone: 'smartphone',
                    acoes: [
                        { key: 'acessar', label: 'Acessar App Mobile' },
                        { key: 'coleta_mac', label: 'Coleta de MAC' },
                        { key: 'requisicoes', label: 'Requisições' }
                    ]
                }
            ]
        };

        const perms = cargo.permissoes || {};
        const tbody = moduloContent.querySelector('#cfg-cargo-perms-body');

        let html = '';
        for (const [nomeMenu, telas] of Object.entries(estruturaCompleta)) {
            html += `<tr style="background:#f1f5f9;"><td colspan="3" style="padding:0.45rem 0.85rem; font-size:0.68rem; font-weight:800; color:var(--cnx-orange); text-transform:uppercase;">${nomeMenu}</td></tr>`;
            telas.forEach(tela => {
                const acoes = tela.acoes || [{ key: 'view', label: 'Visualizar' }, { key: 'create', label: 'Criar' }, { key: 'edit', label: 'Editar' }, { key: 'delete', label: 'Inativar' }];
                const pTela = perms[tela.id] || {};
                const todos = acoes.every(a => !!pTela[a.key]);

                const acoesHtml = acoes.map(a => `
                    <label style="display:inline-flex; align-items:center; gap:5px; padding:3px 7px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:4px; font-size:0.7rem; font-weight:600; cursor:pointer;">
                        <input type="checkbox" class="cfg-chk-perm" data-mod="${tela.id}" data-acao="${a.key}" ${pTela[a.key] ? 'checked' : ''}>
                        <span>${a.label}</span>
                    </label>
                `).join('');

                html += `
                    <tr style="border-bottom:1px solid #f1f5f9;">
                        <td style="padding:0.6rem 0.85rem; font-weight:700; color:var(--cnx-blue); font-size:0.75rem;">${tela.nome}</td>
                        <td style="padding:0.5rem 0.85rem;"><div style="display:flex; flex-wrap:wrap; gap:5px;">${acoesHtml}</div></td>
                        <td style="text-align:center; background:#f8fafc;"><input type="checkbox" class="cfg-chk-perm-all" ${todos ? 'checked' : ''}></td>
                    </tr>
                `;
            });
        }
        tbody.innerHTML = html;

        tbody.querySelectorAll('.cfg-chk-perm-all').forEach(chk => {
            chk.addEventListener('change', (e) => {
                e.target.closest('tr').querySelectorAll('.cfg-chk-perm').forEach(c => c.checked = e.target.checked);
            });
        });

        cargoEstadoOriginal = capturarEstadoCargoAtual();
    }

    moduloContent.querySelector('#btn-cfg-novo-cargo').addEventListener('click', async () => {
        const nome = await abrirPromptPersonalizado('Novo Cargo', 'Informe o nome do novo cargo:', 'Ex: SUPERVISOR DE ESTOQUE', true);
        if (nome === null) return;
        if (!nome.trim()) { window.appAlert('Atenção', 'O nome do cargo é obrigatório.', 'warning'); return; }

        const { data, error } = await window.db.from('cargos').insert([{ nome: nome.trim().toUpperCase(), permissoes: {} }]).select().single();
        if (error) { window.appAlert('Erro', 'Falha ao criar cargo: ' + error.message, 'error'); return; }
        await carregarCargos();
        if (data) selecionarCargo(data.id);
        window.appAlert('Sucesso', 'Cargo criado!', 'success');
    });

    moduloContent.querySelector('#btn-cfg-salvar-cargo').addEventListener('click', async () => {
        if (!cargoSelecionadoId) return;
        const nome = moduloContent.querySelector('#cfg-cargo-nome').value.trim().toUpperCase();
        if (!nome) { window.appAlert('Atenção', 'Informe o nome do cargo.', 'warning'); return; }

        const perms = {};
        moduloContent.querySelectorAll('.cfg-chk-perm').forEach(chk => {
            if (!perms[chk.dataset.mod]) perms[chk.dataset.mod] = {};
            perms[chk.dataset.mod][chk.dataset.acao] = chk.checked;
        });

        const { error } = await window.db.from('cargos').update({ nome, permissoes: perms }).eq('id', cargoSelecionadoId);
        if (error) { window.appAlert('Erro', 'Falha ao salvar cargo.', 'error'); return; }
        await carregarCargos();
        cargoEstadoOriginal = capturarEstadoCargoAtual();
        window.appAlert('Sucesso', 'Cargo e permissões atualizados!', 'success');
    });

    moduloContent.querySelector('#btn-cfg-excluir-cargo').addEventListener('click', async () => {
        if (!cargoSelecionadoId) return;
        const conf = await window.appConfirm('Excluir Cargo', 'Deseja excluir este cargo permanentemente?', 'danger');
        if (!conf) return;
        const { error } = await window.db.from('cargos').delete().eq('id', cargoSelecionadoId);
        if (error) { window.appAlert('Erro', 'Não é possível excluir um cargo vinculado a usuários.', 'error'); return; }
        cargoSelecionadoId = null;
        moduloContent.querySelector('#cfg-cargo-editor').style.display = 'none';
        moduloContent.querySelector('#cfg-cargo-vazio').style.display = 'block';
        await carregarCargos();
        window.appAlert('Sucesso', 'Cargo excluído.', 'success');
    });

    // ================= ABA 5: AUDITORIA (FILTROS ANINHADOS + HINT INTELIGENTE + MODAL EXPORTAR) =================
    const audComboCampo = moduloContent.querySelector('#aud-filtro-campo');
    const audWrapperData = moduloContent.querySelector('#aud-wrapper-data');
    const audDataIni = moduloContent.querySelector('#aud-data-ini');
    const audDataFim = moduloContent.querySelector('#aud-data-fim');
    const audSelUsuario = moduloContent.querySelector('#aud-valor-usuario');
    const audSelAcao = moduloContent.querySelector('#aud-valor-acao');
    const audSelTabela = moduloContent.querySelector('#aud-valor-tabela');
    const audWrapperTexto = moduloContent.querySelector('#aud-wrapper-texto');
    const audInTexto = moduloContent.querySelector('#aud-valor-texto');
    const audModalExport = moduloContent.querySelector('#modal-exportar-auditoria');

    function formatarDataBR(dataStr) {
        if (!dataStr) return '-';
        const [ano, mes, dia] = dataStr.split('T')[0].split('-');
        return (ano && mes && dia) ? `${dia}/${mes}/${ano}` : dataStr;
    }

    async function carregarUsuariosAuditoria() {
        const { data } = await window.db.from('usuarios').select('id, nome_completo').order('nome_completo');
        audSelUsuario.innerHTML = '<option value="">Selecione o Usuário...</option>' +
            (data || []).map(u => `<option value="${u.id}">${u.nome_completo}</option>`).join('');
    }

    async function carregarLogsAuditoria() {
        const tbody = moduloContent.querySelector('#tbody-auditoria');
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem;"><i data-lucide="loader-2" class="lucide-spin"></i></td></tr>`;
        lucide.createIcons();

        const [resLogs, resAlmox, resUsers, resProds, resCargos, resReqs, resEmps, resAjustes] = await Promise.all([
            window.db.from('logs_auditoria').select('*, usuarios(nome_completo)').order('criado_em', { ascending: false }).limit(500),
            window.db.from('almoxarifados').select('id, codigo, descricao'),
            window.db.from('usuarios').select('id, nome_completo'),
            window.db.from('produtos').select('id, codigo, descricao'),
            window.db.from('cargos').select('id, nome'),
            window.db.from('requisicoes').select('id, codigo, almoxarifado_requisitante_snapshot'),
            window.db.from('emprestimos').select('id, codigo, responsavel'),
            window.db.from('ajustes_estoque').select('id, id_entrada_erp, id_inventario_erp, almoxarifado_snapshot')
        ]);

        if (resLogs.error) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#ef4444; padding:2rem;">Erro ao carregar auditoria.</td></tr>`;
            return;
        }

        audCache = {
            almoxarifados: {},
            usuarios: {},
            produtos: {},
            cargos: {},
            requisicoes: {},
            emprestimos: {},
            ajustes: {}
        };

        (resAlmox.data || []).forEach(a => audCache.almoxarifados[String(a.id).toLowerCase()] = `${fmtCodLocal(a.codigo)} - ${a.descricao}`);
        (resUsers.data || []).forEach(u => audCache.usuarios[String(u.id).toLowerCase()] = u.nome_completo);
        (resProds.data || []).forEach(p => audCache.produtos[String(p.id).toLowerCase()] = `${fmtCodLocal(p.codigo)} - ${p.descricao}`);
        (resCargos.data || []).forEach(c => audCache.cargos[String(c.id).toLowerCase()] = c.nome);
        (resReqs.data || []).forEach(r => {
            const cod = String(r.codigo || '').padStart(6, '0');
            audCache.requisicoes[String(r.id).toLowerCase()] = `Req #${cod}`;
        });
        (resEmps.data || []).forEach(e => {
            const cod = String(e.codigo || '').padStart(6, '0');
            audCache.emprestimos[String(e.id).toLowerCase()] = e.responsavel ? `Emp #${cod} (${e.responsavel})` : `Emp #${cod}`;
        });
        (resAjustes.data || []).forEach(aj => {
            const partes = [];
            if (aj.id_entrada_erp) partes.push(`Ent. ${aj.id_entrada_erp}`);
            if (aj.id_inventario_erp) partes.push(`Inv. ${aj.id_inventario_erp}`);
            audCache.ajustes[String(aj.id).toLowerCase()] = partes.length > 0 ? partes.join(' / ') : 'Lote de Ajuste';
        });

        logsAuditoriaBrutos = resLogs.data || [];
        aplicarFiltrosAuditoria();
    }

    audComboCampo.addEventListener('change', () => {
        const val = audComboCampo.value;
        moduloContent.querySelectorAll('.aud-input-dinamico').forEach(el => el.style.display = 'none');
        if (val === 'criado_em') { audWrapperData.style.display = 'flex'; }
        else if (val === 'usuario_id') { audSelUsuario.style.display = 'block'; }
        else if (val === 'acao') { audSelAcao.style.display = 'block'; }
        else if (val === 'tabela') { audSelTabela.style.display = 'block'; }
        else { audWrapperTexto.style.display = 'flex'; audInTexto.value = ''; }
    });

    function adicionarFiltroAuditoria() {
        const campo = audComboCampo.value;
        const labelCampo = audComboCampo.options[audComboCampo.selectedIndex].text.replace(' (Intervalo)', '');
        let valor = null, labelValor = '';

        if (campo === 'criado_em') {
            const ini = audDataIni.value, fim = audDataFim.value;
            if (!ini && !fim) return;
            valor = { ini, fim };
            labelValor = ini && fim ? `${formatarDataBR(ini)} até ${formatarDataBR(fim)}` : (ini ? `A partir de ${formatarDataBR(ini)}` : `Até ${formatarDataBR(fim)}`);
            audDataIni.value = ''; audDataFim.value = '';
        } else if (campo === 'usuario_id') {
            valor = audSelUsuario.value;
            if (!valor) return;
            labelValor = audSelUsuario.options[audSelUsuario.selectedIndex].text;
        } else if (campo === 'acao') {
            valor = audSelAcao.value;
            labelValor = audSelAcao.options[audSelAcao.selectedIndex].text;
        } else if (campo === 'tabela') {
            valor = audSelTabela.value;
            labelValor = audSelTabela.options[audSelTabela.selectedIndex].text;
        } else {
            valor = audInTexto.value.trim();
            if (!valor) return;
            labelValor = valor;
            audInTexto.value = '';
        }

        audFiltrosAtivos.push({ id: Date.now(), campo, labelCampo, valor, labelValor });
        renderizarTagsAuditoria();
        aplicarFiltrosAuditoria();
    }

    window.removerFiltroAuditoria = function(id) {
        audFiltrosAtivos = audFiltrosAtivos.filter(f => f.id !== id);
        renderizarTagsAuditoria();
        aplicarFiltrosAuditoria();
    };

    function renderizarTagsAuditoria() {
        const container = moduloContent.querySelector('#container-aud-tags-inline');
        const lbl = moduloContent.querySelector('#lbl-aud-filtros-ativos');
        container.style.display = 'flex';
        container.style.gap = '4px';
        container.style.alignItems = 'center';
        container.innerHTML = '';

        if (audFiltrosAtivos.length === 0) {
            lbl.style.display = 'inline';
            return;
        }
        lbl.style.display = 'none';

        container.innerHTML = audFiltrosAtivos.map(f => `
            <div style="background: white; border: 1px solid #cbd5e1; padding: 2px 6px; border-radius: 4px; display: flex; align-items: center; gap: 4px; font-size: 0.65rem;">
                <span style="color: #64748b;">${f.labelCampo}:</span>
                <strong style="color: var(--cnx-blue);">${f.labelValor}</strong>
                <button style="background:none; border:none; margin-left: 4px; display:flex; align-items:center;" onclick="window.removerFiltroAuditoria(${f.id})">
                    <i data-lucide="trash-2" style="width: 12px; height: 12px; color: #ef4444; cursor: pointer;"></i>
                </button>
            </div>
        `).join('');
        lucide.createIcons();
    }

    function extrairDadosResumoAuditoria(log) {
        const dados = log.dados_novos || log.dados_anteriores || {};
        const tabela = String(log.tabela || '').toLowerCase();

        const getAlmoxNome = (id, snap) => snap || (id ? audCache.almoxarifados[String(id).toLowerCase()] : null) || null;
        const getProdNome = (id, snap) => snap || (id ? audCache.produtos[String(id).toLowerCase()] : null) || null;
        const getReqNome = (id) => (id ? audCache.requisicoes[String(id).toLowerCase()] : null) || 'Requisição';
        const getEmpNome = (id) => (id ? audCache.emprestimos[String(id).toLowerCase()] : null) || 'Empréstimo';
        const getAjusteNome = (id) => (id ? audCache.ajustes[String(id).toLowerCase()] : null) || 'Lote de Ajuste';

        // Monta um identificador humano e específico para cada tabela
        let identificador = null;

        if (tabela === 'requisicoes') {
            const cod = dados.codigo ? `Req #${String(dados.codigo).padStart(6, '0')}` : 'Requisição';
            const dest = getAlmoxNome(dados.almoxarifado_requisitante_id, dados.almoxarifado_requisitante_snapshot);
            identificador = dest ? `${cod} — ${dest}` : cod;
        } else if (tabela === 'requisicao_itens') {
            const reqLbl = getReqNome(dados.requisicao_id);
            const prodLbl = getProdNome(dados.produto_id, dados.produto_snapshot) || 'Item';
            const qtd = dados.qtd_solicitada !== undefined && dados.qtd_solicitada !== null ? ` (Solic: ${dados.qtd_solicitada})` : '';
            identificador = `${reqLbl} • ${prodLbl}${qtd}`;
        } else if (tabela === 'requisicao_divergencias') {
            const reqLbl = getReqNome(dados.requisicao_id);
            const prodLbl = getProdNome(dados.produto_id, dados.produto_snapshot) || 'Item';
            const qtdInfo = (dados.qtd_enviada !== undefined && dados.qtd_recebida !== undefined)
                ? ` (Env: ${dados.qtd_enviada} / Rec: ${dados.qtd_recebida})`
                : '';
            identificador = `${reqLbl} • Divergência: ${prodLbl}${qtdInfo}`;
        } else if (tabela === 'emprestimos') {
            const cod = dados.codigo ? `Emp #${String(dados.codigo).padStart(6, '0')}` : 'Empréstimo';
            identificador = dados.responsavel ? `${cod} — ${dados.responsavel}` : cod;
        } else if (tabela === 'emprestimo_itens') {
            const empLbl = getEmpNome(dados.emprestimo_id);
            const prodLbl = getProdNome(dados.produto_id, dados.produto_snapshot) || 'Equipamento';
            const qtd = dados.qtd_emprestada !== undefined && dados.qtd_emprestada !== null ? ` (Qtd: ${dados.qtd_emprestada})` : '';
            identificador = `${empLbl} • ${prodLbl}${qtd}`;
        } else if (tabela === 'ajustes_estoque') {
            const partesErp = [];
            if (dados.id_entrada_erp) partesErp.push(`Ent. ${dados.id_entrada_erp}`);
            if (dados.id_inventario_erp) partesErp.push(`Inv. ${dados.id_inventario_erp}`);
            const erpStr = partesErp.length > 0 ? partesErp.join(' / ') : 'Lote de Ajuste';
            const almox = getAlmoxNome(dados.almoxarifado_id, dados.almoxarifado_snapshot);
            identificador = almox ? `${erpStr} — ${almox}` : erpStr;
        } else if (tabela === 'coletas_mac') {
            const mac = dados.mac || 'MAC';
            const prodLbl = getProdNome(dados.produto_consumo_id, dados.produto_snapshot);
            identificador = prodLbl ? `${mac} • ${prodLbl}` : mac;
        } else if (tabela === 'produtos' || tabela === 'almoxarifados') {
            identificador = (dados.codigo && dados.descricao)
                ? `${fmtCodLocal(dados.codigo)} - ${dados.descricao}`
                : (dados.descricao || dados.codigo || 'Cadastro');
        } else if (tabela === 'configuracoes_sistema') {
            identificador = dados.chave ? `Configuração: ${String(dados.chave).toUpperCase()}` : 'Configuração do Sistema';
        }

        if (!identificador) {
            identificador =
                dados.nome_completo ||
                (dados.codigo && dados.descricao ? `${fmtCodLocal(dados.codigo)} - ${dados.descricao}` : null) ||
                dados.descricao ||
                dados.nome ||
                dados.responsavel ||
                dados.mac ||
                (dados.codigo ? `Código ${String(dados.codigo).padStart(6, '0')}` : null) ||
                'Registro';
        }

        const acao = String(log.acao || '').toUpperCase();
        if (acao !== 'UPDATE' || !log.dados_anteriores || !log.dados_novos) {
            return { identificador, mudancas: [] };
        }

        const rotulosCampos = {
            nome: 'Nome', nome_completo: 'Nome Completo', email: 'E-mail', tipo: 'Tipo',
            status: 'Status', ativo: 'Ativo', codigo: 'Código', descricao: 'Descrição',
            cidade: 'Cidade', responsavel: 'Responsável', observacoes: 'Observações',
            observacoes_solicitacao: 'Obs. Solicitação', dados_envio: 'Dados de Envio',
            id_cargo: 'Cargo', cargo_id: 'Cargo', acesso_todos_almoxarifados: 'Acesso a Todos Almox.',
            almoxarifado_id: 'Almox. Origem', almoxarifado_destino_id: 'Almox. Destino',
            almoxarifado_abastecedor_id: 'Almox. Abastecedor',
            almoxarifado_requisitante_id: 'Almox. Solicitante',
            usuario_atendente_id: 'Atendente', usuario_solicitante_id: 'Solicitante',
            usuario_estoquista_id: 'Estoquista', usuario_supervisor_id: 'Supervisor',
            usuario_registro_id: 'Registrado Por',
            produto_id: 'Produto', produto_consumo_id: 'Produto',
            ajuste_estoque_id: 'Lote de Ajuste', ajuste_entrada: 'Conf. Entrada', ajuste_saida: 'Conf. Saída',
            id_entrada_erp: 'ID Entrada IXC', id_inventario_erp: 'ID Inventário IXC',
            requisicao_id: 'Requisição', emprestimo_id: 'Empréstimo',
            qtd_solicitada: 'Qtd. Solicitada', qtd_aprovada: 'Qtd. Aprovada',
            qtd_enviada: 'Qtd. Enviada', qtd_recebida: 'Qtd. Conferida', qtd_emprestada: 'Qtd. Emprestada',
            previsao_devolucao: 'Prev. Devolução', data_devolucao: 'Data Devolução',
            data_emprestimo: 'Data Saída', data_coleta: 'Data Coleta', data_ajuste: 'Data Ajuste',
            numero_pedido: 'Pedido ERP', produto_patrimonio_erp: 'Patrimônio ERP',
            numero_os: 'Nº O.S.', tipo_os: 'Tipo O.S.',
            mac: 'MAC', numero_serie: 'Nº de Série',
            arquivo_assinatura: 'Ficha Assinada',
            tempo_sessao_minutos: 'Tempo de Sessão (min)'
        };

        const mapaTelas = {};
        const mapaAcoes = {};
        if (typeof menuEstrutura !== 'undefined') {
            Object.values(menuEstrutura).forEach(telas => {
                telas.forEach(t => {
                    mapaTelas[t.id] = t.nome;
                    mapaAcoes[t.id] = {};
                    (t.acoes || []).forEach(a => { mapaAcoes[t.id][a.key] = a.label; });
                });
            });
        }

        const traduzirAcaoPerm = (mod, ac) => {
            if (mapaAcoes[mod] && mapaAcoes[mod][ac]) return mapaAcoes[mod][ac];
            const padrao = { view: 'Visualizar', create: 'Criar', edit: 'Editar', delete: 'Inativar/Excluir', approve: 'Aprovar', dispatch: 'Despachar', receive: 'Receber', return: 'Devolver', export: 'Exportar' };
            return padrao[ac] || ac;
        };

        const traduzirValor = (chave, val) => {
            if (val === null || val === undefined || val === '') return 'Vazio';
            if (typeof val === 'boolean') return val ? 'SIM' : 'NÃO';
            const str = String(val);
            const c = chave.toLowerCase();

            if (c === 'arquivo_assinatura' && str.includes('http')) return 'Anexada';
            if (c === 'ajuste_estoque_id') return getAjusteNome(str);
            if (c === 'requisicao_id') return getReqNome(str);
            if (c === 'emprestimo_id') return getEmpNome(str);
            if (c.includes('almoxarifado')) return audCache.almoxarifados[str.toLowerCase()] || str;
            if (c.includes('usuario')) return audCache.usuarios[str.toLowerCase()] || str;
            if (c === 'produto_id' || c === 'produto_consumo_id') return audCache.produtos[str.toLowerCase()] || str;
            if (c === 'id_cargo' || c === 'cargo_id') return audCache.cargos[str.toLowerCase()] || str;
            if ((c.includes('data') || c.includes('previsao')) && str.includes('-')) {
                const p = str.split('T')[0].split('-');
                if (p.length === 3) return `${p[2]}/${p[1]}/${p[0]}`;
            }
            return str;
        };

        const ignorar = [
            'id', 'created_at', 'atualizado_em', 'modificado_em', 'avatar_url', 'senha',
            'produto_snapshot', 'almoxarifado_snapshot', 'almoxarifado_origem_snapshot',
            'almoxarifado_destino_snapshot', 'almoxarifado_requisitante_snapshot',
            'almoxarifado_abastecedor_snapshot'
        ];
        const mudancas = [];

        const extrairMudancasPermissoes = (antP, novP) => {
            const lista = [];
            const mods = [...new Set([...Object.keys(antP || {}), ...Object.keys(novP || {})])];
            mods.forEach(m => {
                if (Object.keys(mapaTelas).length > 0 && !mapaTelas[m]) return;
                const aM = (antP && antP[m]) || {};
                const nM = (novP && novP[m]) || {};
                const acoes = [...new Set([...Object.keys(aM), ...Object.keys(nM)])];
                acoes.forEach(ac => {
                    if (!!aM[ac] !== !!nM[ac]) {
                        const nomeTela = mapaTelas[m] || m;
                        const nomeAcao = traduzirAcaoPerm(m, ac);
                        lista.push({
                            campo: `${nomeTela} (${nomeAcao})`,
                            anterior: aM[ac] ? 'SIM' : 'NÃO',
                            novo: nM[ac] ? 'SIM' : 'NÃO'
                        });
                    }
                });
            });
            return lista;
        };

        Object.keys(log.dados_novos).forEach(k => {
            if (ignorar.includes(k.toLowerCase())) return;
            const vAnt = log.dados_anteriores[k];
            const vNov = log.dados_novos[k];
            if (JSON.stringify(vAnt) === JSON.stringify(vNov)) return;

            if (k === 'permissoes') {
                mudancas.push(...extrairMudancasPermissoes(vAnt, vNov));
            } else if (k === 'historico_acessos') {
                if ((vAnt?.Cargo || '') !== (vNov?.Cargo || '')) {
                    mudancas.push({ campo: 'Cargo', anterior: vAnt?.Cargo || 'Nenhum', novo: vNov?.Cargo || 'Nenhum' });
                }
                if ((vAnt?.Almoxarifados || '') !== (vNov?.Almoxarifados || '')) {
                    mudancas.push({ campo: 'Almoxarifados', anterior: vAnt?.Almoxarifados || 'Nenhum', novo: vNov?.Almoxarifados || 'Nenhum' });
                }
                mudancas.push(...extrairMudancasPermissoes(vAnt?.Permissoes, vNov?.Permissoes));
            } else {
                const labelCampo = rotulosCampos[k.toLowerCase()] || k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                mudancas.push({
                    campo: labelCampo,
                    anterior: traduzirValor(k, vAnt),
                    novo: traduzirValor(k, vNov)
                });
            }
        });

        return { identificador, mudancas };
    }

    function resumirAcaoAuditoriaTexto(log, quebrarLinhas = false) {
        const { identificador, mudancas } = extrairDadosResumoAuditoria(log);
        if (mudancas.length === 0) return identificador;
        const formatadas = mudancas.map(m => `${m.campo}: ${m.anterior} -> ${m.novo}`);
        if (quebrarLinhas) {
            return `${identificador}\n- ${formatadas.join('\n- ')}`;
        }
        return `${identificador} (${formatadas.join(' | ')})`;
    }

    function resumirAcaoAuditoria(log) {
        const { identificador, mudancas } = extrairDadosResumoAuditoria(log);
        if (mudancas.length === 0) return `<strong>${identificador}</strong>`;
        const inline = mudancas.map(m => `${m.campo}: ${m.anterior} → ${m.novo}`).join(' | ');
        return `<strong>${identificador}</strong> <span style="color:#64748b; font-size:0.7rem;">(${inline})</span>`;
    }

    function formatarTooltipAuditoria(log) {
        const { identificador, mudancas } = extrairDadosResumoAuditoria(log);
        let html = `<div style="font-weight: 800; color: var(--cnx-orange); margin-bottom: ${mudancas.length ? '8px' : '0'}; border-bottom: ${mudancas.length ? '1px solid #334155' : 'none'}; padding-bottom: ${mudancas.length ? '5px' : '0'}; font-size: 0.78rem;">${identificador}</div>`;
        if (mudancas.length > 0) {
            html += `<div style="display: flex; flex-direction: column; gap: 5px; max-height: 260px; overflow: hidden;">`;
            mudancas.slice(0, 12).forEach(m => {
                html += `
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 1px dashed #1e293b; padding-bottom: 3px;">
                        <span style="color: #cbd5e1; font-weight: 700; flex-shrink: 0;">${m.campo}:</span>
                        <span style="text-align: right; word-break: break-word;">
                            <span style="color: #fca5a5;">${m.anterior}</span>
                            <span style="color: #94a3b8; margin: 0 4px;">→</span>
                            <span style="color: #86efac; font-weight: 700;">${m.novo}</span>
                        </span>
                    </div>
                `;
            });
            if (mudancas.length > 12) {
                html += `<div style="color: #94a3b8; font-style: italic; margin-top: 2px; text-align: center;">+ ${mudancas.length - 12} alteração(ões)... clique no olho para ver tudo.</div>`;
            }
            html += `</div>`;
        }
        return html;
    }

    function getBadgeAcaoAuditoria(acao) {
        const a = String(acao || '').toUpperCase();
        if (a === 'INSERT' || a === 'CRIAR') return `<span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:4px; font-size:0.65rem; font-weight:800;">CRIOU</span>`;
        if (a === 'UPDATE' || a === 'EDITAR') return `<span style="background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:4px; font-size:0.65rem; font-weight:800;">EDITOU</span>`;
        if (a === 'DELETE' || a === 'EXCLUIR') return `<span style="background:#fee2e2; color:#991b1b; padding:2px 8px; border-radius:4px; font-size:0.65rem; font-weight:800;">EXCLUIU</span>`;
        return `<span style="background:#e0f2fe; color:#0369a1; padding:2px 8px; border-radius:4px; font-size:0.65rem; font-weight:800;">${a}</span>`;
    }

    function aplicarFiltrosAuditoria() {
        let lista = [...logsAuditoriaBrutos];

        audFiltrosAtivos.forEach(f => {
            lista = lista.filter(item => {
                if (f.campo === 'criado_em') {
                    const dt = item.criado_em ? item.criado_em.split('T')[0] : '';
                    if (!dt) return false;
                    if (f.valor.ini && dt < f.valor.ini) return false;
                    if (f.valor.fim && dt > f.valor.fim) return false;
                    return true;
                }
                if (f.campo === 'usuario_id') return String(item.usuario_id) === String(f.valor);
                if (f.campo === 'acao') return String(item.acao || '').toUpperCase() === String(f.valor).toUpperCase();
                if (f.campo === 'tabela') return String(item.tabela || '').toLowerCase() === String(f.valor).toLowerCase();
                if (f.campo === 'registro_id') {
                    const termo = String(f.valor).toLowerCase();
                    const resumoTxt = resumirAcaoAuditoriaTexto(item, false).toLowerCase();
                    return String(item.registro_id || '').toLowerCase().includes(termo) || resumoTxt.includes(termo);
                }
                return true;
            });
        });

        logsAuditoriaFiltrados = lista;
        moduloContent.querySelector('#lbl-aud-exibidos').innerText = lista.length;

        const tbody = moduloContent.querySelector('#tbody-auditoria');
        const tooltip = document.getElementById('aud-smart-tooltip');

        window.renderizarTabelaScroll(tbody, lista, (l, idx) => `
            <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 0.55rem 0.75rem; font-size: 0.73rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${new Date(l.criado_em).toLocaleString('pt-BR')}</td>
                <td style="padding: 0.55rem 0.75rem; font-weight: 700; font-size: 0.75rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${l.usuarios?.nome_completo || 'Sistema'}">${l.usuarios?.nome_completo || 'Sistema'}</td>
                <td style="padding: 0.55rem 0.5rem; text-align: center;">${getBadgeAcaoAuditoria(l.acao)}</td>
                <td style="padding: 0.55rem 0.75rem; font-size: 0.73rem; text-transform: uppercase; color: var(--cnx-blue); font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${(l.tabela || '-').replace(/_/g, ' ')}</td>
                <td class="aud-celula-resumo" data-idx="${idx}" style="padding: 0.55rem 0.75rem; font-size: 0.75rem; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: help;">${resumirAcaoAuditoria(l)}</td>
                <td style="padding: 0.55rem 0.5rem; text-align: center;">
                    ${l.tabela && l.registro_id ? `<button onclick="window.abrirHistorico('${l.tabela}', '${l.registro_id}')" title="Ver detalhes completos da alteração" style="background:none; border:none; color:var(--cnx-blue); cursor:pointer;"><i data-lucide="eye" style="width:16px;"></i></button>` : '-'}
                </td>
            </tr>
        `, {
            colspan: 6,
            emptyMessage: 'Nenhum registro encontrado.',
            onBatchRendered: (tbodyEl) => {
                tbodyEl.querySelectorAll('.aud-celula-resumo:not([data-tooltip-bound])').forEach(td => {
                    td.dataset.tooltipBound = '1';
                    td.addEventListener('mouseenter', () => {
                        const log = logsAuditoriaFiltrados[Number(td.dataset.idx)];
                        if (!log || !tooltip) return;

                        tooltip.innerHTML = formatarTooltipAuditoria(log);
                        tooltip.style.display = 'block';
                        tooltip.style.visibility = 'hidden';

                        const rect = td.getBoundingClientRect();
                        const tipRect = tooltip.getBoundingClientRect();
                        const margem = 10;

                        const cabeAbaixo = (rect.bottom + tipRect.height + margem) <= window.innerHeight;
                        const top = cabeAbaixo ? (rect.bottom + 6) : Math.max(margem, rect.top - tipRect.height - 6);

                        let left = rect.left;
                        if (left + tipRect.width > window.innerWidth - margem) {
                            left = window.innerWidth - tipRect.width - margem;
                        }
                        if (left < margem) left = margem;

                        tooltip.style.top = `${top}px`;
                        tooltip.style.left = `${left}px`;
                        tooltip.style.visibility = 'visible';
                    });

                    td.addEventListener('mouseleave', () => {
                        if (tooltip) tooltip.style.display = 'none';
                    });
                });
            }
        });
    }

    moduloContent.querySelector('#btn-aud-add-filtro').addEventListener('click', adicionarFiltroAuditoria);
    moduloContent.querySelector('#btn-aud-aplicar').addEventListener('click', adicionarFiltroAuditoria);
    moduloContent.querySelector('#btn-aud-limpar').addEventListener('click', () => {
        audFiltrosAtivos = [];
        audDataIni.value = ''; audDataFim.value = ''; audInTexto.value = '';
        renderizarTagsAuditoria();
        aplicarFiltrosAuditoria();
    });
    moduloContent.querySelector('#btn-aud-refresh').addEventListener('click', () => {
        const icon = moduloContent.querySelector('#btn-aud-refresh .refresh-icon');
        if (icon) icon.classList.add('lucide-spin');
        carregarLogsAuditoria().finally(() => { if (icon) icon.classList.remove('lucide-spin'); });
    });

    moduloContent.querySelector('#btn-aud-gerar-rel').addEventListener('click', () => {
        if (logsAuditoriaFiltrados.length === 0) {
            window.appAlert('Atenção', 'Nenhum registro de auditoria para exportar.', 'warning');
            return;
        }
        moduloContent.querySelector('#lbl-qtd-aud-export').innerText = logsAuditoriaFiltrados.length;
        audModalExport.style.display = 'flex';
        lucide.createIcons();
    });

    moduloContent.querySelector('#btn-fechar-modal-aud-export').addEventListener('click', () => { audModalExport.style.display = 'none'; });

    moduloContent.querySelector('#btn-aud-confirmar-excel').addEventListener('click', () => {
        audModalExport.style.display = 'none';
        const cab = ['Data/Hora', 'Usuário', 'Ação', 'Módulo', 'Registro', 'Alterações Realizadas'];
        const esc = v => `"${String(v || '').replace(/"/g, '""')}"`;
        const linhas = logsAuditoriaFiltrados.map(l => {
            const { identificador, mudancas } = extrairDadosResumoAuditoria(l);
            const textoMudancas = mudancas.map(m => `${m.campo}: ${m.anterior} -> ${m.novo}`).join('\n');
            return [
                new Date(l.criado_em).toLocaleString('pt-BR'),
                l.usuarios?.nome_completo || 'Sistema',
                l.acao,
                (l.tabela || '-').replace(/_/g, ' ').toUpperCase(),
                identificador,
                textoMudancas
            ].map(esc).join(';');
        });
        baixarCSV(`auditoria_${new Date().toISOString().split('T')[0]}.csv`, [cab.join(';'), ...linhas].join('\r\n'));
    });

    moduloContent.querySelector('#btn-aud-confirmar-pdf').addEventListener('click', () => {
        audModalExport.style.display = 'none';
        if (!window.jspdf) { window.appAlert('Erro', 'Biblioteca PDF indisponível.', 'error'); return; }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'pt', 'a4');
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margem = 35;
        const larguraUtil = pageWidth - (margem * 2);
        const larguraResumo = larguraUtil - (82 + 120 + 52 + 88);

        doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(0, 43, 91);
        doc.text("RELATÓRIO DE AUDITORIA E LOGS DE USO - SMART CNX", margem, 38);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(100, 100, 100);
        doc.text(`Emitido em: ${new Date().toLocaleString('pt-BR')} por ${nomeUsuarioLogado}   |   Registros: ${logsAuditoriaFiltrados.length}`, margem, 52);

        doc.autoTable({
            startY: 64,
            tableWidth: larguraUtil,
            head: [["Data/Hora", "Usuário", "Ação", "Módulo", "O que foi feito (Resumo e Alterações)"]],
            body: logsAuditoriaFiltrados.map(l => [
                new Date(l.criado_em).toLocaleString('pt-BR'),
                l.usuarios?.nome_completo || 'Sistema',
                l.acao,
                (l.tabela || '-').replace(/_/g, ' ').toUpperCase(),
                resumirAcaoAuditoriaTexto(l, true)
            ]),
            theme: 'grid',
            styles: { fontSize: 7.5, cellPadding: 5, valign: 'top', overflow: 'linebreak' },
            alternateRowStyles: { fillColor: [248, 250, 252] },
            headStyles: { fillColor: [0, 43, 91], textColor: [255, 255, 255], fontStyle: 'bold' },
            columnStyles: {
                0: { cellWidth: 82 },
                1: { cellWidth: 120, fontStyle: 'bold' },
                2: { cellWidth: 52, halign: 'center', fontStyle: 'bold' },
                3: { cellWidth: 88 },
                4: { cellWidth: larguraResumo }
            },
            margin: { left: margem, right: margem, bottom: 35 },
            didDrawPage: () => {
                doc.setFontSize(7); doc.setTextColor(140, 140, 140); doc.setFont("helvetica", "normal");
                doc.text(`Smart CNX - Auditoria do Sistema`, margem, pageHeight - 15);
                doc.text(`Página ${doc.internal.getNumberOfPages()}`, pageWidth - margem, pageHeight - 15, { align: 'right' });
            }
        });
        window.open(doc.output('bloburl'), '_blank');
    });

    // ================= ABA 6: BACKUP E IMPORTAÇÃO (TODAS AS TABELAS) =================
    function baixarCSV(nomeArquivo, conteudo) {
        const blob = new Blob(['\uFEFF' + conteudo], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = nomeArquivo;
        document.body.appendChild(a); a.click();
        document.body.removeChild(a); URL.revokeObjectURL(url);
    }

    function renderizarGridBackup() {
        aplicarVisibilidadeBotoesBackupJson();
        atualizarLabelUltimoBackupCompleto();

        const podeExportar = typeof window.temPermissao === 'function' ? window.temPermissao('cfg_backup', 'view') : isAdmin;
        const podeImportar = typeof window.temPermissao === 'function' ? window.temPermissao('cfg_backup', 'create') : isAdmin;

        const grid = moduloContent.querySelector('#cfg-grid-backup-tabelas');
        grid.innerHTML = TABELAS_BACKUP.map(t => {
            const permiteImportar = t.id !== 'logs_auditoria' && podeImportar;
            const ultimoTab = historicoBackups?.tabelas?.[t.id];
            const dataUltTab = ultimoTab?.data ? new Date(ultimoTab.data).toLocaleString('pt-BR') : 'Nenhum backup realizado';
            const hintExportar = `Exportar ${t.nome} (CSV)&#10;Último backup: ${dataUltTab}`;

            return `
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 0.7rem 0.9rem; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
                    <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                        <i data-lucide="${t.icone}" style="width: 18px; height: 18px; color: var(--cnx-orange); flex-shrink: 0;"></i>
                        <div style="overflow: hidden;">
                            <div style="font-weight: 800; font-size: 0.78rem; color: var(--cnx-blue); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${t.nome}</div>
                            <div style="font-size: 0.66rem; color: #64748b; font-family: monospace;">${t.id}</div>
                        </div>
                    </div>
                    <div style="display: flex; gap: 6px; flex-shrink: 0;">
                        ${podeExportar ? `
                        <button class="btn-exp-tabela" data-tabela="${t.id}" title="${hintExportar}" style="width: 32px; height: 32px; background: white; border: 1px solid #cbd5e1; color: var(--cnx-blue); border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                            <i data-lucide="download" style="width: 15px;"></i>
                        </button>` : ''}
                        ${permiteImportar ? `
                        <button class="btn-imp-tabela" data-tabela="${t.id}" data-nome="${t.nome}" title="Importar dados para ${t.nome} (CSV)" style="width: 32px; height: 32px; background: #fff7ed; border: 1px solid #fdba74; color: #c2410c; border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                            <i data-lucide="upload" style="width: 15px;"></i>
                        </button>` : ''}
                    </div>
                </div>
            `;
        }).join('');
        lucide.createIcons();

        grid.querySelectorAll('.btn-exp-tabela').forEach(btn => {
            btn.addEventListener('click', () => exportarTabelaCSV(btn.dataset.tabela));
        });

        grid.querySelectorAll('.btn-imp-tabela').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!window.temPermissao('cfg_backup', 'create')) {
                    window.appAlert('Acesso Negado', 'Você não tem permissão para importar dados.', 'error');
                    return;
                }
                const conf1 = await window.appConfirm(
                    'Iniciar Importação de Dados',
                    `Você está prestes a importar dados para a tabela <strong>${btn.dataset.nome} (${btn.dataset.tabela})</strong>.<br><br>Linhas com ID existente serão atualizadas e linhas sem ID serão adicionadas. Deseja selecionar o arquivo CSV?`,
                    'warning',
                    'Sim, selecionar CSV',
                    'Cancelar'
                );
                if (!conf1) return;
                tabelaParaImportar = { id: btn.dataset.tabela, nome: btn.dataset.nome };
                moduloContent.querySelector('#cfg-input-import-csv').click();
            });
        });
    }

    async function exportarTabelaCSV(tabela) {
        if (!window.temPermissao('cfg_backup', 'view')) {
            window.appAlert('Acesso Negado', 'Você não tem permissão para exportar tabelas.', 'error');
            return;
        }
        const { data, error } = await window.db.from(tabela).select('*');
        if (error) { window.appAlert('Erro', `Falha ao exportar ${tabela}: ${error.message}`, 'error'); return; }
        if (!data || data.length === 0) { window.appAlert('Aviso', `A tabela ${tabela} está vazia.`, 'warning'); return; }

        const chaves = Object.keys(data[0]);
        const esc = v => `"${String(typeof v === 'object' && v !== null ? JSON.stringify(v) : (v ?? '')).replace(/"/g, '""')}"`;
        const linhas = data.map(row => chaves.map(k => esc(row[k])).join(';'));
        baixarCSV(`backup_${tabela}_${new Date().toISOString().split('T')[0]}.csv`, [chaves.join(';'), ...linhas].join('\r\n'));

        try {
            historicoBackups.tabelas = historicoBackups.tabelas || {};
            historicoBackups.tabelas[tabela] = {
                data: new Date().toISOString(),
                usuario: nomeUsuarioLogado
            };
            await salvarConfigChave('backup_historico', historicoBackups);
            renderizarGridBackup();
        } catch (err) {
            console.warn('Não foi possível registrar histórico do backup individual:', err);
        }

        window.appAlert('Backup Gerado', `Exportação de ${tabela} concluída (${data.length} registros).`, 'success');
    }

    function parseCSV(texto) {
        const limpo = texto.replace(/^\uFEFF/, '').trim();
        const linhas = limpo.split(/\r?\n/).filter(l => l.trim() !== '');
        if (linhas.length < 2) return [];

        const sep = linhas[0].includes(';') ? ';' : ',';
        const splitLinha = (linha) => {
            const res = [];
            let atual = '', emAspas = false;
            for (let i = 0; i < linha.length; i++) {
                const c = linha[i];
                if (c === '"') {
                    if (emAspas && linha[i + 1] === '"') { atual += '"'; i++; }
                    else emAspas = !emAspas;
                } else if (c === sep && !emAspas) {
                    res.push(atual); atual = '';
                } else {
                    atual += c;
                }
            }
            res.push(atual);
            return res;
        };

        const cabecalho = splitLinha(linhas[0]).map(h => h.trim());
        const registros = [];

        for (let i = 1; i < linhas.length; i++) {
            const cols = splitLinha(linhas[i]);
            const obj = {};
            cabecalho.forEach((col, idx) => {
                let val = cols[idx] !== undefined ? cols[idx].trim() : '';
                if (col === 'id' && val === '') return;
                if (val === '') { obj[col] = null; }
                else if (val === 'true') { obj[col] = true; }
                else if (val === 'false') { obj[col] = false; }
                else if ((val.startsWith('{') && val.endsWith('}')) || (val.startsWith('[') && val.endsWith(']'))) {
                    try { obj[col] = JSON.parse(val); } catch { obj[col] = val; }
                } else {
                    obj[col] = val;
                }
            });
            registros.push(obj);
        }
        return registros;
    }

    moduloContent.querySelector('#cfg-input-import-csv').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file || !tabelaParaImportar) return;

        try {
            const texto = await file.text();
            const registros = parseCSV(texto);

            if (registros.length === 0) {
                window.appAlert('Arquivo Inválido', 'O arquivo CSV não contém registros válidos para importação.', 'error');
                return;
            }

            const colunas = Object.keys(registros[0]).join(', ');

            const conf2 = await window.appConfirm(
                'Conferência do Arquivo CSV (Passo 2 de 3)',
                `Arquivo: <strong>${file.name}</strong><br>Tabela destino: <strong>${tabelaParaImportar.id}</strong><br>Registros encontrados: <strong>${registros.length}</strong><br><br><small style="color:#64748b;">Colunas detectadas: ${colunas}</small><br><br>Os dados estão corretos?`,
                'warning',
                'Sim, prosseguir',
                'Cancelar'
            );
            if (!conf2) return;

            const conf3 = await window.appConfirm(
                'Confirmação Crítica (Passo 3 de 3)',
                `<strong style="color:#dc2626;">ATENÇÃO:</strong> Esta operação gravará <strong>${registros.length} registro(s)</strong> diretamente no banco de dados de produção e NÃO pode ser desfeita automaticamente.<br><br>Tem certeza absoluta que deseja continuar?`,
                'danger',
                'Tenho certeza',
                'Abortar'
            );
            if (!conf3) return;

            const palavraChave = await abrirPromptPersonalizado(
                'Confirmação Final de Segurança',
                `Para confirmar a importação de <strong>${registros.length}</strong> registros, digite exatamente o nome da tabela:<br><strong style="color:#dc2626; font-family:monospace;">${tabelaParaImportar.id}</strong>`,
                tabelaParaImportar.id,
                false
            );
            if (palavraChave !== tabelaParaImportar.id) {
                window.appAlert('Importação Cancelada', 'O nome da tabela não foi confirmado corretamente. Nenhuma alteração foi feita.', 'info');
                return;
            }

            const tamanhoLote = 100;
            for (let i = 0; i < registros.length; i += tamanhoLote) {
                const lote = registros.slice(i, i + tamanhoLote);
                const { error } = await window.db.from(tabelaParaImportar.id).upsert(lote);
                if (error) throw error;
            }

            window.appAlert('Importação Concluída', `${registros.length} registro(s) importado(s) com sucesso em ${tabelaParaImportar.id}!`, 'success', 4000);
        } catch (err) {
            console.error('Erro na importação CSV:', err);
            window.appAlert('Erro na Importação', err.message || 'Verifique a formatação das colunas e tente novamente.', 'error', 5000);
        } finally {
            tabelaParaImportar = null;
        }
    });

    // ================= BACKUP COMPLETO POR PERÍODO (JSON) & RESTAURAÇÃO SEGURA =================
    let modoImportJson = 'dry_run'; // 'dry_run' | 'real'
    const BUCKETS_BACKUP = ['requisicoes-assinaturas', 'emprestimos-assinaturas', 'avatar_usuario'];

    // Controle das Sub-abas (Backup Completo x Individual)
    const bkpSubtabBtns = moduloContent.querySelectorAll('.cfg-bkp-subtab-btn');
    const bkpSubtabContents = moduloContent.querySelectorAll('.cfg-bkp-subtab-content');

    bkpSubtabBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const target = e.currentTarget;
            const targetId = target.dataset.target;

            bkpSubtabBtns.forEach(b => {
                const ativo = b === target;
                b.classList.toggle('active', ativo);
                b.style.background = ativo ? 'var(--cnx-blue)' : '#f8fafc';
                b.style.color = ativo ? 'white' : '#475569';
                b.style.borderColor = ativo ? 'var(--cnx-blue)' : '#cbd5e1';
                b.style.fontWeight = ativo ? '800' : '700';
            });

            bkpSubtabContents.forEach(c => {
                c.style.display = c.id === targetId ? 'block' : 'none';
            });
        });
    });

    function atualizarLabelUltimoBackupCompleto() {
        const el = moduloContent.querySelector('#lbl-cfg-ultimo-backup-completo');
        if (!el) return;

        const info = historicoBackups?.completo;
        if (!info || !info.data) {
            el.title = 'Nenhum backup completo registrado ainda';
            el.innerHTML = `<i data-lucide="clock" style="width: 13px; height: 13px; color: var(--cnx-orange);"></i><span>Último backup: <strong>Nenhum</strong></span>`;
            lucide.createIcons();
            return;
        }

        const dataFmt = new Date(info.data).toLocaleString('pt-BR');
        const periodoTxt = info.periodo_label || 'Backup Total';
        el.title = `Período do último backup: ${periodoTxt}${info.usuario ? `\nRealizado por: ${info.usuario}` : ''}`;
        el.innerHTML = `<i data-lucide="clock" style="width: 13px; height: 13px; color: #16a34a;"></i><span>Último backup: <strong style="color: var(--cnx-blue);">${dataFmt}</strong></span>`;
        lucide.createIcons();
    }

    // Bloqueia todos os 3 botões e anima o botão que disparou a ação
    function iniciarOperacaoBotoesBackup(btnAtivoId, textoLoading) {
        const ids = ['#btn-cfg-bkp-exportar-json', '#btn-cfg-bkp-simular-json', '#btn-cfg-bkp-restaurar-json'];
        const estadoAnterior = [];

        ids.forEach(sel => {
            const btn = moduloContent.querySelector(sel);
            if (!btn) return;
            estadoAnterior.push({ btn, html: btn.innerHTML });
            btn.disabled = true;

            if (sel === btnAtivoId) {
                btn.classList.add('cnx-btn-saving');
                const loaderHtml = typeof window.getCnxLoader === 'function'
                    ? window.getCnxLoader('sm')
                    : `<i data-lucide="loader-2" class="lucide-spin" style="width: 15px;"></i>`;
                btn.innerHTML = `${loaderHtml} <span>${textoLoading}</span>`;
            } else {
                btn.style.opacity = '0.45';
                btn.style.cursor = 'not-allowed';
            }
        });
        lucide.createIcons();

        return () => {
            estadoAnterior.forEach(({ btn, html }) => {
                btn.classList.remove('cnx-btn-saving');
                btn.style.opacity = '';
                btn.style.cursor = 'pointer';
                btn.innerHTML = html;
                btn.disabled = false;
            });
            lucide.createIcons();
        };
    }

    // Modal persistente de resultado da Simulação / Restauração com Tabela Comparativa
    function exibirModalResultadoBackup({ sucesso, isDryRun, titulo, subtitulo, comparativo = [], erroDetalhe = '' }) {
        document.getElementById('modal-resultado-backup-json')?.remove();

        const corTopo = sucesso ? '#15803d' : '#b91c1c';
        const corBgStatus = sucesso ? '#f0fdf4' : '#fef2f2';
        const corBordaStatus = sucesso ? '#86efac' : '#fca5a5';
        const corTextoStatus = sucesso ? '#166534' : '#991b1b';
        const iconeStatus = sucesso ? 'check-circle-2' : 'x-circle';
        const seloTexto = sucesso
            ? (isDryRun ? 'SIMULAÇÃO APROVADA — SEM ALTERAÇÕES NO BANCO' : 'RESTAURAÇÃO CONCLUÍDA COM SUCESSO')
            : (isDryRun ? 'ERRO NA SIMULAÇÃO — ROLLBACK AUTOMÁTICO' : 'ERRO NA RESTAURAÇÃO — ROLLBACK AUTOMÁTICO');

        const textoParaCopiar = [
            `${titulo} (${seloTexto})`,
            subtitulo,
            '',
            ...(comparativo.length > 0 ? [
                'Tabela / Bucket | No Banco | No Backup | Novos | Existentes',
                ...comparativo.map(c => `- ${c.tabela}: Banco=${c.banco} | Backup=${c.backup} | Novos=${c.novos} | Existentes=${c.existentes}`)
            ] : []),
            ...(erroDetalhe ? ['', `Detalhes do erro: ${erroDetalhe}`] : [])
        ].join('\n');

        const tabelaHtml = comparativo.length > 0
            ? `<div style="max-height: 280px; overflow-y: auto; border: 1px solid #cbd5e1; border-radius: 6px;">
                <table style="width: 100%; border-collapse: collapse; font-size: 0.72rem;">
                    <thead>
                        <tr style="background: var(--cnx-blue); color: white; position: sticky; top: 0;">
                            <th style="padding: 6px 8px; text-align: left;">Tabela / Bucket</th>
                            <th style="padding: 6px 6px; text-align: center; width: 68px;">No Banco</th>
                            <th style="padding: 6px 6px; text-align: center; width: 68px;">No Backup</th>
                            <th style="padding: 6px 6px; text-align: center; width: 62px;">Novos</th>
                            <th style="padding: 6px 6px; text-align: center; width: 72px;">Existentes</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${comparativo.map(c => `
                            <tr style="border-bottom: 1px solid #f1f5f9;">
                                <td style="padding: 5px 8px; font-weight: 700; color: #334155; font-family: monospace;">${c.tabela}</td>
                                <td style="padding: 5px 6px; text-align: center; color: #475569;">${c.banco}</td>
                                <td style="padding: 5px 6px; text-align: center; font-weight: 700; color: var(--cnx-blue);">${c.backup}</td>
                                <td style="padding: 5px 6px; text-align: center; font-weight: 800; color: ${c.novos > 0 ? '#16a34a' : '#94a3b8'};">${c.novos > 0 ? `+${c.novos}` : '0'}</td>
                                <td style="padding: 5px 6px; text-align: center; color: #64748b;">${c.existentes}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
               </div>`
            : '';

        const erroHtml = erroDetalhe
            ? `<div style="margin-top: 0.75rem; background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 0.75rem; font-size: 0.74rem; color: #991b1b; font-family: monospace; word-break: break-word;">${erroDetalhe}</div>`
            : '';

        document.body.insertAdjacentHTML('beforeend', `
            <div class="modal-overlay" id="modal-resultado-backup-json" style="display: flex; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(3px); z-index: 12000; align-items: center; justify-content: center; padding: 1rem;">
                <div class="modal-box" style="background: white; border-radius: 10px; width: 100%; max-width: 620px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.3); overflow: hidden;">
                    <div style="background: ${corTopo}; padding: 1rem 1.25rem; color: white; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
                        <div style="display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 0.95rem;">
                            <i data-lucide="${iconeStatus}" style="width: 20px; height: 20px;"></i>
                            <span>${titulo}</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <button type="button" id="btn-copiar-res-bkp" title="Copiar conteúdo" style="width: 32px; height: 32px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.35); background: rgba(255,255,255,0.14); color: white; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                                <i data-lucide="copy" style="width: 15px; height: 15px;"></i>
                            </button>
                            <button type="button" id="btn-fechar-res-bkp" title="Fechar" style="width: 32px; height: 32px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.35); background: rgba(255,255,255,0.14); color: white; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                                <i data-lucide="x" style="width: 16px; height: 16px;"></i>
                            </button>
                        </div>
                    </div>

                    <div style="padding: 1.25rem;">
                        <div style="background: ${corBgStatus}; border: 1px solid ${corBordaStatus}; border-left: 4px solid ${corTopo}; border-radius: 6px; padding: 0.75rem 0.9rem; margin-bottom: 1rem;">
                            <div style="font-size: 0.72rem; font-weight: 900; color: ${corTextoStatus}; letter-spacing: 0.3px;">${seloTexto}</div>
                            <div style="font-size: 0.76rem; color: ${corTextoStatus}; margin-top: 3px; opacity: 0.92;">${subtitulo}</div>
                        </div>
                        ${tabelaHtml}
                        ${erroHtml}
                    </div>
                </div>
            </div>
        `);

        const modalEl = document.getElementById('modal-resultado-backup-json');
        const btnCopiar = document.getElementById('btn-copiar-res-bkp');
        const btnFechar = document.getElementById('btn-fechar-res-bkp');
        lucide.createIcons();

        btnFechar?.addEventListener('click', () => modalEl?.remove());

        btnCopiar?.addEventListener('click', async () => {
            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(textoParaCopiar);
                } else {
                    const ta = document.createElement('textarea');
                    ta.value = textoParaCopiar;
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    ta.remove();
                }
                btnCopiar.innerHTML = `<i data-lucide="check" style="width: 15px; height: 15px;"></i>`;
                btnCopiar.title = 'Conteúdo copiado!';
                lucide.createIcons();
                setTimeout(() => {
                    if (document.body.contains(btnCopiar)) {
                        btnCopiar.innerHTML = `<i data-lucide="copy" style="width: 15px; height: 15px;"></i>`;
                        btnCopiar.title = 'Copiar conteúdo';
                        lucide.createIcons();
                    }
                }, 1800);
            } catch (err) {
                console.error('Erro ao copiar resultado:', err);
            }
        });
    }

    // Utilitários Base64 para arquivos dos Buckets
    function blobParaBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const res = String(reader.result || '');
                const idx = res.indexOf(',');
                resolve(idx !== -1 ? res.slice(idx + 1) : res);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }

    function base64ParaBlob(base64, contentType = 'application/octet-stream') {
        const bin = atob(base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Blob([bytes], { type: contentType });
    }

    async function exportarArquivosBuckets(dataIni, dataFim) {
        const storageData = {};
        const iniMs = dataIni ? new Date(`${dataIni}T00:00:00`).getTime() : null;
        const fimMs = dataFim ? new Date(`${dataFim}T23:59:59.999`).getTime() : null;

        for (const bucket of BUCKETS_BACKUP) {
            storageData[bucket] = [];
            const { data: lista, error } = await window.db.storage.from(bucket).list('', { limit: 1000 });
            if (error || !lista) continue;

            const arquivos = lista.filter(f => {
                if (!f.name || f.name === '.emptyFolderPlaceholder') return false;
                if (bucket !== 'avatar_usuario' && f.created_at) {
                    const ts = new Date(f.created_at).getTime();
                    if (iniMs && ts < iniMs) return false;
                    if (fimMs && ts > fimMs) return false;
                }
                return true;
            });

            for (const arq of arquivos) {
                const { data: blob, error: dlErr } = await window.db.storage.from(bucket).download(arq.name);
                if (dlErr || !blob) continue;
                const base64 = await blobParaBase64(blob);
                storageData[bucket].push({
                    name: arq.name,
                    contentType: blob.type || arq.metadata?.mimetype || 'application/octet-stream',
                    size: blob.size || arq.metadata?.size || 0,
                    base64
                });
            }
        }
        return storageData;
    }

    async function restaurarArquivosBuckets(storageObj) {
        const resumoStorage = {};
        if (!storageObj || typeof storageObj !== 'object') return resumoStorage;

        for (const [bucket, arquivos] of Object.entries(storageObj)) {
            if (!Array.isArray(arquivos) || arquivos.length === 0) continue;
            let enviados = 0;
            for (const arq of arquivos) {
                if (!arq?.name || !arq?.base64) continue;
                const blob = base64ParaBlob(arq.base64, arq.contentType);
                const { error } = await window.db.storage
                    .from(bucket)
                    .upload(arq.name, blob, { contentType: arq.contentType, upsert: true });
                if (!error) enviados++;
            }
            resumoStorage[`bucket:${bucket}`] = enviados;
        }
        return resumoStorage;
    }

    // Busca todos os registros paginando de 1000 em 1000 (evita limite padrão do Supabase)
    async function buscarTabelaPaginada(tabela, aplicarFiltroFn = null) {
        const pageSize = 1000;
        let from = 0;
        let acumulado = [];

        while (true) {
            let q = window.db.from(tabela).select('*').range(from, from + pageSize - 1);
            if (typeof aplicarFiltroFn === 'function') q = aplicarFiltroFn(q);
            const { data, error } = await q;
            if (error) throw new Error(`Tabela ${tabela}: ${error.message}`);
            if (!data || data.length === 0) break;
            acumulado = acumulado.concat(data);
            if (data.length < pageSize) break;
            from += pageSize;
        }
        return acumulado;
    }

    // Busca registros filhos por lista de IDs pais em lotes (evita URL longa no .in())
    async function buscarPorIdsEmLote(tabela, coluna, ids) {
        const unicos = [...new Set((ids || []).filter(Boolean))];
        if (unicos.length === 0) return [];
        const chunkSize = 150;
        let resultado = [];

        for (let i = 0; i < unicos.length; i += chunkSize) {
            const slice = unicos.slice(i, i + chunkSize);
            const { data, error } = await window.db.from(tabela).select('*').in(coluna, slice);
            if (error) throw new Error(`Tabela ${tabela}: ${error.message}`);
            if (data) resultado = resultado.concat(data);
        }
        return resultado;
    }

    function aplicarVisibilidadeBotoesBackupJson() {
        const podeExportar = typeof window.temPermissao === 'function' ? window.temPermissao('cfg_backup', 'view') : isAdmin;
        const podeRestaurar = isAdmin && (typeof window.temPermissao === 'function' ? window.temPermissao('cfg_backup', 'create') : true);

        const btnExp = moduloContent.querySelector('#btn-cfg-bkp-exportar-json');
        const btnSim = moduloContent.querySelector('#btn-cfg-bkp-simular-json');
        const btnRes = moduloContent.querySelector('#btn-cfg-bkp-restaurar-json');

        if (btnExp) btnExp.style.display = podeExportar ? 'flex' : 'none';
        if (btnSim) btnSim.style.display = podeRestaurar ? 'flex' : 'none';
        if (btnRes) btnRes.style.display = podeRestaurar ? 'flex' : 'none';
    }

    moduloContent.querySelector('#btn-cfg-bkp-exportar-json')?.addEventListener('click', async () => {
        if (typeof window.temPermissao === 'function' && !window.temPermissao('cfg_backup', 'view')) {
            window.appAlert('Acesso Negado', 'Você não tem permissão para exportar backups.', 'error');
            return;
        }

        const dataIni = moduloContent.querySelector('#cfg-bkp-data-ini')?.value || '';
        const dataFim = moduloContent.querySelector('#cfg-bkp-data-fim')?.value || '';
        const incluirLogs = !!moduloContent.querySelector('#cfg-bkp-incluir-logs')?.checked;
        const incluirBuckets = !!moduloContent.querySelector('#cfg-bkp-incluir-buckets')?.checked;

        if (dataIni && dataFim && dataIni > dataFim) {
            window.appAlert('Atenção', 'A Data Inicial não pode ser maior que a Data Final.', 'warning');
            return;
        }

        const liberarBotoes = iniciarOperacaoBotoesBackup(
            '#btn-cfg-bkp-exportar-json',
            incluirBuckets ? 'Baixando dados e arquivos...' : 'Gerando backup...'
        );

        try {
            const filtroTimestamp = (col) => (q) => {
                if (dataIni) q = q.gte(col, `${dataIni}T00:00:00`);
                if (dataFim) q = q.lte(col, `${dataFim}T23:59:59.999`);
                return q;
            };
            const filtroDate = (col) => (q) => {
                if (dataIni) q = q.gte(col, dataIni);
                if (dataFim) q = q.lte(col, dataFim);
                return q;
            };

            const [unidades, cargos, produtos, almoxarifados, usuarios, usuario_almoxarifados, configuracoes_sistema] = await Promise.all([
                buscarTabelaPaginada('unidades'),
                buscarTabelaPaginada('cargos'),
                buscarTabelaPaginada('produtos'),
                buscarTabelaPaginada('almoxarifados'),
                buscarTabelaPaginada('usuarios'),
                buscarTabelaPaginada('usuario_almoxarifados'),
                buscarTabelaPaginada('configuracoes_sistema')
            ]);

            const [requisicoes, emprestimos, ajustesBase, coletas_mac] = await Promise.all([
                buscarTabelaPaginada('requisicoes', filtroTimestamp('criado_em')),
                buscarTabelaPaginada('emprestimos', filtroDate('data_emprestimo')),
                buscarTabelaPaginada('ajustes_estoque', filtroDate('data_ajuste')),
                buscarTabelaPaginada('coletas_mac', filtroDate('data_coleta'))
            ]);

            const idsAjustesJaIncluidos = new Set(ajustesBase.map(a => a.id));
            const idsAjustesFaltantes = [...new Set(coletas_mac.map(c => c.ajuste_estoque_id).filter(id => id && !idsAjustesJaIncluidos.has(id)))];
            const ajustesExtras = await buscarPorIdsEmLote('ajustes_estoque', 'id', idsAjustesFaltantes);
            const ajustes_estoque = [...ajustesBase, ...ajustesExtras];

            const reqIds = requisicoes.map(r => r.id);
            const empIds = emprestimos.map(em => em.id);
            const [requisicao_itens, requisicao_divergencias, emprestimo_itens] = await Promise.all([
                buscarPorIdsEmLote('requisicao_itens', 'requisicao_id', reqIds),
                buscarPorIdsEmLote('requisicao_divergencias', 'requisicao_id', reqIds),
                buscarPorIdsEmLote('emprestimo_itens', 'emprestimo_id', empIds)
            ]);

            const logs_auditoria = incluirLogs
                ? await buscarTabelaPaginada('logs_auditoria', filtroTimestamp('criado_em'))
                : [];

            const storage = incluirBuckets
                ? await exportarArquivosBuckets(dataIni, dataFim)
                : {};

            const backupObj = {
                versao_backup: '1.1',
                sistema: 'Smart CNX',
                gerado_em: new Date().toISOString(),
                gerado_por: nomeUsuarioLogado,
                periodo: {
                    data_inicial: dataIni || null,
                    data_final: dataFim || null,
                    incluir_logs: incluirLogs,
                    incluir_buckets: incluirBuckets
                },
                tabelas: {
                    unidades,
                    cargos,
                    produtos,
                    almoxarifados,
                    usuarios,
                    usuario_almoxarifados,
                    configuracoes_sistema,
                    requisicoes,
                    requisicao_itens,
                    requisicao_divergencias,
                    emprestimos,
                    emprestimo_itens,
                    ajustes_estoque,
                    coletas_mac,
                    logs_auditoria
                },
                storage
            };

            // Nomenclatura padronizada do arquivo
            let nomeArquivo = 'Backup Total.json';
            let periodoLabel = 'Backup Total';
            if (dataIni || dataFim) {
                const iniBr = dataIni ? formatarDataBR(dataIni) : 'Início';
                const fimBr = dataFim ? formatarDataBR(dataFim) : formatarDataBR(new Date().toISOString());
                periodoLabel = `${iniBr} a ${fimBr}`;
                nomeArquivo = `Backup Completo ${iniBr.replace(/\//g, '-')} a ${fimBr.replace(/\//g, '-')}.json`;
            }

            const totalRegistros = Object.values(backupObj.tabelas).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
            const totalArquivos = Object.values(storage).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);

            const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = nomeArquivo;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            // Salva data e período do último backup completo
            try {
                historicoBackups.completo = {
                    data: new Date().toISOString(),
                    periodo_label: periodoLabel,
                    usuario: nomeUsuarioLogado
                };
                await salvarConfigChave('backup_historico', historicoBackups);
                atualizarLabelUltimoBackupCompleto();
            } catch (err) {
                console.warn('Não foi possível salvar histórico do backup completo:', err);
            }

            const infoArqs = incluirBuckets ? ` e ${totalArquivos} arquivo(s) de buckets` : '';
            window.appAlert('Backup Gerado', `Arquivo <strong>${nomeArquivo}</strong> baixado com sucesso (${totalRegistros} registros${infoArqs}).`, 'success', 4500);
        } catch (err) {
            console.error('Erro ao gerar backup JSON:', err);
            window.appAlert('Erro no Backup', err.message || 'Não foi possível gerar o arquivo de backup.', 'error', 5000);
        } finally {
            liberarBotoes();
        }
    });

    moduloContent.querySelector('#btn-cfg-bkp-simular-json')?.addEventListener('click', () => {
        if (!isAdmin) {
            window.appAlert('Acesso Negado', 'Apenas administradores podem simular ou restaurar backups completos.', 'error');
            return;
        }
        modoImportJson = 'dry_run';
        moduloContent.querySelector('#cfg-input-import-json')?.click();
    });

    moduloContent.querySelector('#btn-cfg-bkp-restaurar-json')?.addEventListener('click', async () => {
        if (!isAdmin) {
            window.appAlert('Acesso Negado', 'Apenas administradores podem restaurar backups completos.', 'error');
            return;
        }
        const conf = await window.appConfirm(
            'Restaurar Backup Completo (JSON)',
            'Recomendamos executar primeiro a <strong>Simulação</strong>.<br><br>A restauração roda em transação única (se ocorrer qualquer erro, nada é alterado). Deseja selecionar o arquivo JSON?',
            'warning',
            'Sim, selecionar JSON',
            'Cancelar'
        );
        if (!conf) return;
        modoImportJson = 'real';
        moduloContent.querySelector('#cfg-input-import-json')?.click();
    });

    moduloContent.querySelector('#cfg-input-import-json')?.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;

        const isDryRun = modoImportJson === 'dry_run';
        let liberarBotoes = null;

        try {
            const texto = await file.text();
            const json = JSON.parse(texto);
            const tabelas = json?.tabelas;
            const storage = json?.storage || {};

            if (!tabelas || typeof tabelas !== 'object') {
                window.appAlert('Arquivo Inválido', 'Este arquivo não é um backup válido do Smart CNX.', 'error');
                return;
            }

            const resumoArquivo = Object.entries(tabelas)
                .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
                .map(([nome, arr]) => `• <strong>${nome}</strong>: ${arr.length}`);

            Object.entries(storage).forEach(([bucket, arr]) => {
                if (Array.isArray(arr) && arr.length > 0) {
                    resumoArquivo.push(`• <strong>bucket:${bucket}</strong>: ${arr.length} arquivo(s)`);
                }
            });

            if (!isDryRun) {
                const conf1 = await window.appConfirm(
                    'Conferência do Backup (Passo 1 de 2)',
                    `Arquivo: <strong>${file.name}</strong><br>Período: <strong>${json.periodo?.data_inicial ? formatarDataBR(json.periodo.data_inicial) : 'Início'} até ${json.periodo?.data_final ? formatarDataBR(json.periodo.data_final) : 'Hoje'}</strong><br><br><div style="max-height:150px; overflow-y:auto; text-align:left; font-size:0.75rem; background:#f8fafc; padding:8px; border-radius:4px; border:1px solid #e2e8f0;">${resumoArquivo.join('<br>') || 'Nenhum registro.'}</div><br>Deseja prosseguir com a restauração?`,
                    'warning',
                    'Sim, prosseguir',
                    'Cancelar'
                );
                if (!conf1) return;

                const palavra = await abrirPromptPersonalizado(
                    'Confirmação Final de Restauração',
                    `Esta operação gravará os dados do backup diretamente no banco em produção.<br>Digite exatamente <strong style="color:#dc2626; font-family:monospace;">RESTAURAR</strong> para confirmar:`,
                    'RESTAURAR',
                    true
                );
                if (String(palavra || '').trim().toUpperCase() !== 'RESTAURAR') {
                    window.appAlert('Restauração Cancelada', 'Nenhuma alteração foi feita no banco de dados.', 'info');
                    return;
                }
            }

            liberarBotoes = iniciarOperacaoBotoesBackup(
                isDryRun ? '#btn-cfg-bkp-simular-json' : '#btn-cfg-bkp-restaurar-json',
                isDryRun ? 'Simulando...' : 'Restaurando...'
            );

            const { data, error } = await window.db.rpc('restaurar_backup_json', {
                p_backup: { tabelas },
                p_dry_run: isDryRun
            });

            if (error) throw error;

            const comparativoFinal = Array.isArray(data?.comparativo) ? [...data.comparativo] : [];

            // Compara (e restaura se não for simulação) os arquivos de cada bucket presente no JSON
            for (const [bucket, arquivos] of Object.entries(storage)) {
                if (!Array.isArray(arquivos) || arquivos.length === 0) continue;
                const { data: listaAtual } = await window.db.storage.from(bucket).list('', { limit: 1000 });
                const nomesAtuais = new Set((listaAtual || []).filter(f => f.name && f.name !== '.emptyFolderPlaceholder').map(f => f.name));

                const novosArq = arquivos.filter(a => a?.name && !nomesAtuais.has(a.name)).length;
                const existArq = arquivos.filter(a => a?.name && nomesAtuais.has(a.name)).length;

                comparativoFinal.push({
                    tabela: `bucket:${bucket}`,
                    banco: nomesAtuais.size,
                    backup: arquivos.length,
                    novos: novosArq,
                    existentes: existArq
                });
            }

            if (!isDryRun && Object.keys(storage).length > 0) {
                await restaurarArquivosBuckets(storage);
            }

            exibirModalResultadoBackup({
                sucesso: true,
                isDryRun,
                titulo: isDryRun ? 'Resultado da Simulação' : 'Resultado da Restauração',
                subtitulo: data?.mensagem || 'Operação concluída com sucesso.',
                comparativo: comparativoFinal
            });
        } catch (err) {
            console.error('Erro ao processar backup JSON:', err);
            exibirModalResultadoBackup({
                sucesso: false,
                isDryRun,
                titulo: isDryRun ? 'Falha na Simulação' : 'Falha na Restauração',
                subtitulo: 'Nenhuma alteração foi gravada no banco de dados (rollback automático).',
                erroDetalhe: err?.message || String(err)
            });
        } finally {
            if (typeof liberarBotoes === 'function') liberarBotoes();
        }
    });    

    // ================= ABA 7: SOBRE + CONTADOR SUPABASE =================
    function formatarBytes(bytes) {
        if (!bytes || bytes <= 0) return '0 B';
        const unidades = ['B', 'KB', 'MB', 'GB'];
        const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), unidades.length - 1);
        return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${unidades[i]}`;
    }

    async function carregarEstatisticasSupabase() {
        const LIMITE_DB = 500 * 1024 * 1024;
        const LIMITE_ST = 1024 * 1024 * 1024;

        const btnRefresh = moduloContent.querySelector('#btn-cfg-atualizar-stats');
        const refreshIcon = btnRefresh?.querySelector('.refresh-icon');
        const elTabelas = moduloContent.querySelector('#stat-total-tabelas');
        const elArquivos = moduloContent.querySelector('#stat-total-arquivos');
        const elDbUsado = moduloContent.querySelector('#stat-db-usado');
        const elDbDisp = moduloContent.querySelector('#stat-db-disp');
        const elDbPct = moduloContent.querySelector('#stat-db-pct');
        const elDbBar = moduloContent.querySelector('#stat-db-bar');
        const elStUsado = moduloContent.querySelector('#stat-st-usado');
        const elStDisp = moduloContent.querySelector('#stat-st-disp');
        const elStPct = moduloContent.querySelector('#stat-st-pct');
        const elStBar = moduloContent.querySelector('#stat-st-bar');

        const spinnerHtml = typeof window.getCnxLoader === 'function'
            ? window.getCnxLoader('sm')
            : `<i data-lucide="loader-2" class="lucide-spin" style="width: 16px; height: 16px; display: inline-block;"></i>`;

        if (btnRefresh) btnRefresh.disabled = true;
        if (refreshIcon) refreshIcon.classList.add('lucide-spin');
        if (elTabelas) elTabelas.innerHTML = spinnerHtml;
        if (elArquivos) elArquivos.innerHTML = spinnerHtml;
        if (elDbUsado) elDbUsado.innerText = 'Carregando...';
        if (elDbDisp) elDbDisp.innerText = '...';
        if (elDbPct) elDbPct.innerText = '...';
        if (elStUsado) elStUsado.innerText = 'Carregando...';
        if (elStDisp) elStDisp.innerText = '...';
        if (elStPct) elStPct.innerText = '...';
        lucide.createIcons();

        try {
            const { data: dbStats, error: rpcErr } = await window.db.rpc('get_db_stats');
            if (!rpcErr && dbStats) {
                const dbBytes = Number(dbStats.db_bytes) || 0;
                const dbPct = Math.min((dbBytes / LIMITE_DB) * 100, 100);
                if (elTabelas) elTabelas.innerText = dbStats.total_tabelas ?? '-';
                if (elDbUsado) elDbUsado.innerText = formatarBytes(dbBytes);
                if (elDbDisp) elDbDisp.innerText = formatarBytes(Math.max(LIMITE_DB - dbBytes, 0));
                if (elDbPct) elDbPct.innerText = `${dbPct.toFixed(1)}%`;
                if (elDbBar) elDbBar.style.width = `${dbPct}%`;
            } else {
                if (elTabelas) elTabelas.innerText = TABELAS_BACKUP.length;
                if (elDbUsado) elDbUsado.innerText = 'Execute o SQL RPC';
                if (elDbDisp) elDbDisp.innerText = '500 MB';
                if (elDbPct) elDbPct.innerText = '0%';
            }

            const buckets = ['requisicoes-assinaturas', 'emprestimos-assinaturas', 'avatar_usuario'];
            let totalArquivos = 0;
            let totalBytesSt = 0;

            for (const b of buckets) {
                const { data: lista } = await window.db.storage.from(b).list('', { limit: 1000 });
                if (lista && lista.length > 0) {
                    const arquivosReais = lista.filter(f => f.name !== '.emptyFolderPlaceholder');
                    totalArquivos += arquivosReais.length;
                    arquivosReais.forEach(f => { totalBytesSt += Number(f.metadata?.size || 0); });
                }
            }

            const stPct = Math.min((totalBytesSt / LIMITE_ST) * 100, 100);
            if (elArquivos) elArquivos.innerText = totalArquivos;
            if (elStUsado) elStUsado.innerText = formatarBytes(totalBytesSt);
            if (elStDisp) elStDisp.innerText = formatarBytes(Math.max(LIMITE_ST - totalBytesSt, 0));
            if (elStPct) elStPct.innerText = `${stPct.toFixed(2)}%`;
            if (elStBar) elStBar.style.width = `${stPct}%`;
        } catch (err) {
            console.error('Erro ao carregar estatísticas Supabase:', err);
            if (elTabelas) elTabelas.innerText = '-';
            if (elArquivos) elArquivos.innerText = '-';
            if (elDbUsado) elDbUsado.innerText = 'Erro';
            if (elStUsado) elStUsado.innerText = 'Erro';
        } finally {
            if (refreshIcon) refreshIcon.classList.remove('lucide-spin');
            if (btnRefresh) btnRefresh.disabled = false;
        }
    }

    moduloContent.querySelector('#btn-cfg-atualizar-stats').addEventListener('click', () => {
        carregarEstatisticasSupabase();
    });

    moduloContent.querySelector('#btn-cfg-copiar-link').addEventListener('click', async () => {
        const link = moduloContent.querySelector('#cfg-sobre-link').value;
        try {
            await navigator.clipboard.writeText(link);
            window.appAlert('Copiado', 'Link da aplicação copiado para a área de transferência!', 'success', 1800);
        } catch {
            moduloContent.querySelector('#cfg-sobre-link').select();
            document.execCommand('copy');
            window.appAlert('Copiado', 'Link copiado!', 'success', 1800);
        }
    });

    moduloContent.querySelector('#btn-cfg-salvar-link').addEventListener('click', async () => {
        if (typeof window.temPermissao === 'function' && !window.temPermissao('cfg_sobre', 'edit')) {
            window.appAlert('Acesso Negado', 'Você não tem permissão para alterar o link da aplicação.', 'error');
            return;
        }
        const link = moduloContent.querySelector('#cfg-sobre-link').value.trim();
        if (!link) { window.appAlert('Atenção', 'Informe um link válido.', 'warning'); return; }
        try {
            await salvarConfigChave('sobre', { link_app: link });
            sobreLinkOriginal = link;
            window.appAlert('Sucesso', 'Link da aplicação salvo com sucesso!', 'success');
        } catch (err) {
            window.appAlert('Erro', 'Não foi possível salvar o link.', 'error');
        }
    });

    // ================= VALIDAÇÃO DE FORMULÁRIO SUJO (ALTERAÇÕES NÃO SALVAS) =================
    let regrasEstadoOriginal = null;
    let bucketsEstadoOriginal = null;
    let sobreLinkOriginal = '';
    let cargoEstadoOriginal = null;

    function capturarEstadoRegras() {
        return JSON.stringify({
            prazo: moduloContent.querySelector('#cfg-regra-prazo')?.value ?? '',
            sessao: moduloContent.querySelector('#cfg-regra-tempo-sessao')?.value ?? '',
            anexoReq: !!moduloContent.querySelector('#cfg-regra-anexo-req')?.checked,
            anexoEmp: !!moduloContent.querySelector('#cfg-regra-anexo-emp')?.checked
        });
    }

    function capturarEstadoBuckets() {
        return JSON.stringify({
            req: moduloContent.querySelector('#cfg-bucket-req')?.value ?? '',
            emp: moduloContent.querySelector('#cfg-bucket-emp')?.value ?? ''
        });
    }

    function capturarEstadoCargoAtual() {
        if (!cargoSelecionadoId) return null;
        const perms = Array.from(moduloContent.querySelectorAll('.cfg-chk-perm'))
            .filter(c => c.checked)
            .map(c => `${c.dataset.mod}:${c.dataset.acao}`)
            .sort();
        return JSON.stringify({
            nome: moduloContent.querySelector('#cfg-cargo-nome')?.value ?? '',
            perms
        });
    }

    function sincronizarSnapshotsConfiguracoes() {
        contaEstadoOriginal = {
            tempoSessao: moduloContent.querySelector('#cfg-conta-tempo-sessao')?.value.trim() || '',
            tema: contaTemaSelecionado
        };
        regrasEstadoOriginal = capturarEstadoRegras();
        bucketsEstadoOriginal = capturarEstadoBuckets();
        sobreLinkOriginal = moduloContent.querySelector('#cfg-sobre-link')?.value ?? '';
        cargoEstadoOriginal = capturarEstadoCargoAtual();
    }

    function temAlteracoesPendentesConfig() {
        const s1 = moduloContent.querySelector('#cfg-nova-senha')?.value || '';
        const s2 = moduloContent.querySelector('#cfg-confirma-senha')?.value || '';
        const rawTempo = moduloContent.querySelector('#cfg-conta-tempo-sessao')?.value.trim() || '';

        const contaSuja =
            Boolean(contaAvatarArquivoPendente) ||
            (senhaLiberadaParaEdicao && Boolean(s1 || s2)) ||
            rawTempo !== contaEstadoOriginal.tempoSessao ||
            contaTemaSelecionado !== contaEstadoOriginal.tema;

        const regrasSuja = regrasEstadoOriginal !== null && capturarEstadoRegras() !== regrasEstadoOriginal;
        const bucketsSuja = bucketsEstadoOriginal !== null && capturarEstadoBuckets() !== bucketsEstadoOriginal;
        const sobreSuja = (moduloContent.querySelector('#cfg-sobre-link')?.value ?? '') !== sobreLinkOriginal;

        const estadoCargoAtual = capturarEstadoCargoAtual();
        const cargoSuja = cargoSelecionadoId !== null && cargoEstadoOriginal !== null && estadoCargoAtual !== cargoEstadoOriginal;

        return contaSuja || regrasSuja || bucketsSuja || sobreSuja || cargoSuja;
    }

    function descartarAlteracoesVisuaisConfig() {
        // Restaura tema (caso tenha sido pré-visualizado sem salvar)
        contaTemaSelecionado = contaEstadoOriginal.tema;
        window.aplicarTemaSistema?.(contaEstadoOriginal.tema, usuarioLogadoId);
        initSeletorTemaConfiguracoes();

        // Limpa avatar pendente
        contaAvatarArquivoPendente = null;
        if (inAvatarFile) inAvatarFile.value = '';
        const lblPendente = moduloContent.querySelector('#cfg-avatar-pendente-lbl');
        if (lblPendente) lblPendente.style.display = 'none';
        const previewEl = moduloContent.querySelector('#cfg-avatar-preview');
        const avatarAtual = moduloContent.querySelector('#cfg-avatar-preview img')?.dataset.urlSalva;
        if (previewEl && avatarAtual) {
            previewEl.innerHTML = `<img src="${avatarAtual}" data-url-salva="${avatarAtual}" style="width:100%; height:100%; object-fit:cover;">`;
        }

        // Reseta senha
        resetarEstadoSenhaConta();

        // Restaura tempo de sessão da conta
        const inTempoConta = moduloContent.querySelector('#cfg-conta-tempo-sessao');
        if (inTempoConta) inTempoConta.value = contaEstadoOriginal.tempoSessao;

        // Restaura regras, buckets e link
        if (regrasEstadoOriginal) {
            const r = JSON.parse(regrasEstadoOriginal);
            if (moduloContent.querySelector('#cfg-regra-prazo')) moduloContent.querySelector('#cfg-regra-prazo').value = r.prazo;
            if (moduloContent.querySelector('#cfg-regra-tempo-sessao')) moduloContent.querySelector('#cfg-regra-tempo-sessao').value = r.sessao;
            if (moduloContent.querySelector('#cfg-regra-anexo-req')) moduloContent.querySelector('#cfg-regra-anexo-req').checked = r.anexoReq;
            if (moduloContent.querySelector('#cfg-regra-anexo-emp')) moduloContent.querySelector('#cfg-regra-anexo-emp').checked = r.anexoEmp;
        }
        if (bucketsEstadoOriginal) {
            const b = JSON.parse(bucketsEstadoOriginal);
            if (moduloContent.querySelector('#cfg-bucket-req')) moduloContent.querySelector('#cfg-bucket-req').value = b.req;
            if (moduloContent.querySelector('#cfg-bucket-emp')) moduloContent.querySelector('#cfg-bucket-emp').value = b.emp;
        }
        if (moduloContent.querySelector('#cfg-sobre-link')) {
            moduloContent.querySelector('#cfg-sobre-link').value = sobreLinkOriginal;
        }
    }

    window.verificarAlteracoesConfiguracoes = async function() {
        if (!document.body.contains(moduloContent)) return true;
        if (!temAlteracoesPendentesConfig()) return true;

        const conf = await window.appConfirm(
            'Descartar Alterações?',
            'Existem alterações não salvas nas configurações. Deseja sair e descartá-las?',
            'warning',
            'Sim, descartar',
            'Não, continuar'
        );
        if (!conf) return false;

        descartarAlteracoesVisuaisConfig();
        return true;
    };

    await carregarInicial();
})();