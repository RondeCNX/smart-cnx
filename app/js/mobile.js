// app/js/mobile.js
(async function initAppMobile() {

    // ================= FORMATAÇÃO PADRÃO 6 ALGARISMOS =================
    const fmtCod = (codigo) => {
        if (typeof window.fmtCod === 'function') return window.fmtCod(codigo);
        if (codigo === null || codigo === undefined || codigo === '') return '-';
        const str = String(codigo).trim();
        return /^\d+$/.test(str) ? str.padStart(6, '0') : str;
    };

    // ================= BLOQUEIO DO GERENCIADOR DE SENHAS (GOOGLE/CHROME) =================
    function bloquearGerenciadorSenhasMobile() {
        const campos = document.querySelectorAll('input, textarea');

        campos.forEach((el, idx) => {
            if (el.type === 'hidden' || el.type === 'checkbox' || el.type === 'file') return;

            el.setAttribute('data-lpignore', 'true');
            el.setAttribute('data-1p-ignore', 'true');
            el.setAttribute('data-form-type', 'other');
            el.setAttribute('spellcheck', 'false');
            el.setAttribute('autocorrect', 'off');

            if (el.type === 'password') {
                el.setAttribute('autocomplete', 'new-password');
                el.setAttribute('name', `cnx_pass_${idx}_${Date.now()}`);

                el.readOnly = true;
                el.addEventListener('focus', () => { el.readOnly = false; });
                el.addEventListener('blur', () => { el.readOnly = true; });
            } else {
                el.setAttribute('autocomplete', 'off');
                el.setAttribute('name', `cnx_field_${idx}_${Date.now()}`);
            }
        });
    }

    bloquearGerenciadorSenhasMobile();

    if (window.lucide) lucide.createIcons();

    // Converte automaticamente para CAIXA ALTA enquanto digita (exceto campos de senha)
    document.addEventListener('input', (e) => {
        const el = e.target;
        if (!el) return;
        if (el.id === 'm-nova-senha' || el.id === 'm-confirma-senha') return;
        const isTexto = (el.tagName === 'TEXTAREA') || (el.tagName === 'INPUT' && el.type === 'text');
        if (!isTexto) return;

        const pos = el.selectionStart;
        const upper = el.value.toUpperCase();
        if (el.value !== upper) {
            el.value = upper;
            if (typeof pos === 'number') el.setSelectionRange(pos, pos);
        }
    });

    let permissoesMobile = { acessar: false, coleta_mac: false, requisicoes: false };
    let usuario = null;
    let isAdmin = false;
    let almoxarifadosPermitidos = [];
    let todosAlmoxarifados = [];
    let almoxMap = {};
    let produtosCache = [];
    let requisicoesCache = [];

    // Estado de Navegação e Pilha de Modais (History API)
    let viewAtual = 'home';
    let pilhaModais = [];
    let reqFormSujo = false;
    let popupAberto = false;

    // Estado do Modal Seletor (Tabela de Busca)
    let seletorListaAtual = [];
    let seletorCallback = null;

    // Estado Coleta MAC
    let html5QrCode = null;
    let scannerAtivo = false;
    let camerasDisponiveis = [];
    let cameraSelecionadaId = localStorage.getItem('cnx_mobile_camera_id') || '';
    let zoomAtual = parseFloat(localStorage.getItem('cnx_mobile_camera_zoom') || '1.5') || 1.5;
    const NIVEIS_ZOOM = [1, 1.5, 2, 2.5];
    let lanternaAtiva = false;
    let suportaLanterna = false;

    let confAlmoxId = null;
    let confAlmoxNome = '';
    let confAlmoxDestinoId = null;
    let confAlmoxDestinoNome = '';
    let confTipo = 'Estoque';
    let modeloSelecionado = null;
    let etapaScan = 'MAC';
    let macTemp = '';
    let loteMac = [];
    let bloqueioLeitura = false;

    // Estado Requisição Form
    let reqFormItens = [];
    let reqFormItensOriginais = [];

    // ================= RETORNO TÁTIL E SONORO GLOBAL =================
    let feedbackTatilAtivo = localStorage.getItem('cnx_mobile_haptic') !== '0';
    let feedbackSonoroAtivo = localStorage.getItem('cnx_mobile_sound') !== '0';

    const HAPTIC_PADROES = {
        toque: 10,
        sucesso: [15, 40, 20],
        alerta: [35, 45, 35]
    };

    let audioCtx = null;
    function desbloquearAudio() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            if (!audioCtx) audioCtx = new AudioContextClass();
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const buffer = audioCtx.createBuffer(1, 1, 22050);
            const source = audioCtx.createBufferSource();
            source.buffer = buffer;
            source.connect(audioCtx.destination);
            source.start(0);
        } catch {}
    }
    document.addEventListener('touchstart', desbloquearAudio, { once: true, passive: true });
    document.addEventListener('click', desbloquearAudio, { once: true });

    function tocarSomInterface(tipo = 'toque') {
        if (!feedbackSonoroAtivo) return;
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            if (!audioCtx) audioCtx = new AudioContextClass();
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const agora = audioCtx.currentTime;

            const tocarPulso = (freqIni, freqFim, inicio, duracao, onda = 'sine', vol = 0.08) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = onda;
                osc.frequency.setValueAtTime(freqIni, inicio);
                if (freqFim && freqFim !== freqIni) {
                    osc.frequency.exponentialRampToValueAtTime(freqFim, inicio + duracao);
                }

                gain.gain.setValueAtTime(0.001, inicio);
                gain.gain.exponentialRampToValueAtTime(vol, inicio + 0.008);
                gain.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);

                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(inicio);
                osc.stop(inicio + duracao + 0.015);
            };

            if (tipo === 'sucesso') {
                tocarPulso(780, 780, agora, 0.08, 'triangle', 0.13);
                tocarPulso(1040, 1040, agora + 0.09, 0.12, 'triangle', 0.14);
            } else if (tipo === 'alerta') {
                tocarPulso(360, 320, agora, 0.09, 'triangle', 0.14);
                tocarPulso(280, 240, agora + 0.1, 0.12, 'triangle', 0.14);
            } else {
                tocarPulso(620, 480, agora, 0.028, 'sine', 0.07);
            }
        } catch {}
    }

    function vibrarTatil(tipo = 'toque') {
        if (!feedbackTatilAtivo) return;
        if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
        const padrao = HAPTIC_PADROES[tipo] ?? HAPTIC_PADROES.toque;
        try {
            navigator.vibrate(padrao);
        } catch {}
    }

    function feedbackInteracao(tipo = 'toque') {
        vibrarTatil(tipo);
        tocarSomInterface(tipo);
    }

    // Disparo automático ao tocar em elementos interativos
    document.addEventListener('click', (e) => {
        const alvo = e.target.closest(
            'button:not(:disabled), .m-picker-btn, .m-tab-btn, [data-req-tab], #seletor-tbody tr[data-id], .m-menu-item, .m-footer-user'
        );
        if (!alvo) return;
        feedbackInteracao('toque');
    }, { passive: true });

    function injetarCardFeedbackContaMobile() {
        if (document.getElementById('m-card-feedback')) return;
        const viewConta = document.getElementById('view-conta');
        const btnLogout = document.getElementById('btn-m-logout');
        if (!viewConta) return;

        const card = document.createElement('div');
        card.id = 'm-card-feedback';
        card.className = 'm-card';
        card.style.marginBottom = '12px';
        card.innerHTML = `
            <div style="font-size: 0.78rem; font-weight: 800; color: var(--cnx-blue); text-transform: uppercase; display: flex; align-items: center; gap: 6px; margin-bottom: 10px;">
                <i data-lucide="vibrate" style="width: 16px; height: 16px; color: var(--cnx-orange);"></i>
                <span>Retorno Tátil e Sonoro</span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 10px;">
                <label style="display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 0.82rem; font-weight: 600; color: #334155; cursor: pointer;">
                    <span>Vibração ao tocar (Tátil)</span>
                    <input type="checkbox" id="m-chk-haptic" ${feedbackTatilAtivo ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--cnx-orange); cursor: pointer;">
                </label>
                <label style="display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 0.82rem; font-weight: 600; color: #334155; cursor: pointer;">
                    <span>Som de clique nos botões</span>
                    <input type="checkbox" id="m-chk-sound" ${feedbackSonoroAtivo ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--cnx-orange); cursor: pointer;">
                </label>
            </div>
        `;

        if (btnLogout && btnLogout.parentNode) {
            btnLogout.parentNode.insertBefore(card, btnLogout);
        } else {
            viewConta.appendChild(card);
        }

        card.querySelector('#m-chk-haptic')?.addEventListener('change', (e) => {
            feedbackTatilAtivo = e.target.checked;
            localStorage.setItem('cnx_mobile_haptic', feedbackTatilAtivo ? '1' : '0');
            if (feedbackTatilAtivo) vibrarTatil('toque');
        });

        card.querySelector('#m-chk-sound')?.addEventListener('change', (e) => {
            feedbackSonoroAtivo = e.target.checked;
            localStorage.setItem('cnx_mobile_sound', feedbackSonoroAtivo ? '1' : '0');
            if (feedbackSonoroAtivo) tocarSomInterface('toque');
        });

        if (window.lucide) lucide.createIcons();
    }

    function temPermissaoMobile(chave) {
        if (isAdmin) return true;
        return Boolean(permissoesMobile?.[chave]);
    }

    function almoxarifadoPermitido(id) {
        if (!id) return false;
        return almoxarifadosPermitidos.some(a => String(a.id) === String(id));
    }

    function aplicarPermissoesInterfaceMobile() {
        const podeColeta = temPermissaoMobile('coleta_mac');
        const podeReq = temPermissaoMobile('requisicoes');

        document.querySelectorAll('#btn-menu-coleta, #btn-fab-coleta, [data-acao="coleta"], [data-view="coleta"]').forEach(el => {
            if (el.id === 'view-coleta') return;
            el.style.display = podeColeta ? '' : 'none';
        });

        document.querySelectorAll('#btn-menu-req, #btn-fab-nova-req, #btn-nova-req-mobile, [data-acao="requisicoes"], [data-view="requisicoes"]').forEach(el => {
            if (el.id === 'view-requisicoes') return;
            el.style.display = podeReq ? '' : 'none';
        });

        const fab = document.getElementById('btn-fab-acoes');
        if (fab && !podeColeta && !podeReq) {
            fab.style.display = 'none';
        }
    }

    // ================= POP-UPS PERSONALIZADOS =================
    function mAlert(titulo, msg) {
        const tLower = String(titulo || '').toLowerCase();
        if (tLower.includes('sucesso') || tLower.includes('concluído')) {
            feedbackInteracao('sucesso');
        } else if (tLower.includes('erro') || tLower.includes('atenção') || tLower.includes('negado') || tLower.includes('duplicad')) {
            feedbackInteracao('alerta');
        }

        return new Promise((resolve) => {
            popupAberto = true;
            const modal = document.getElementById('m-popup');
            document.getElementById('m-popup-title').innerText = titulo;
            document.getElementById('m-popup-msg').innerHTML = msg;
            document.getElementById('m-popup-cancel').style.display = 'none';
            const btnOk = document.getElementById('m-popup-ok');
            btnOk.innerText = 'OK';
            modal.classList.add('show');
            btnOk.onclick = () => {
                modal.classList.remove('show');
                popupAberto = false;
                resolve(true);
            };
        });
    }

    function mConfirm(titulo, msg, txtOk = 'Confirmar') {
        return new Promise((resolve) => {
            popupAberto = true;
            const modal = document.getElementById('m-popup');
            document.getElementById('m-popup-title').innerText = titulo;
            document.getElementById('m-popup-msg').innerHTML = msg;
            const btnCancel = document.getElementById('m-popup-cancel');
            const btnOk = document.getElementById('m-popup-ok');
            btnCancel.style.display = 'flex';
            btnOk.innerText = txtOk;
            modal.classList.add('show');
            btnOk.onclick = () => {
                modal.classList.remove('show');
                popupAberto = false;
                resolve(true);
            };
            btnCancel.onclick = () => {
                modal.classList.remove('show');
                popupAberto = false;
                resolve(false);
            };
        });
    }

    let toastTimer = null;

    function mostrarToast(msg, tipo = 'success', duracao = 1800) {
        const el = document.getElementById('m-toast');
        if (!el) return;
        el.innerText = msg;
        el.className = `m-toast ${tipo} show`;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            el.classList.remove('show');
        }, duracao);
    }

    function tocarBipConfirmacao(tipo = 'mac') {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            if (!audioCtx) audioCtx = new AudioContextClass();
            if (audioCtx.state === 'suspended') audioCtx.resume();

            const tocarNota = (freq, inicio, duracao, onda = 'triangle', vol = 0.5) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = onda;
                osc.frequency.setValueAtTime(freq, inicio);

                gain.gain.setValueAtTime(0.001, inicio);
                gain.gain.exponentialRampToValueAtTime(vol, inicio + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);

                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(inicio);
                osc.stop(inicio + duracao + 0.02);
            };

            const agora = audioCtx.currentTime;
            if (tipo === 'alerta') {
                tocarNota(440, agora, 0.11, 'sawtooth', 0.25);
                tocarNota(330, agora + 0.12, 0.16, 'sawtooth', 0.25);
            } else if (tipo === 'serial') {
                tocarNota(1050, agora, 0.11);
                tocarNota(1400, agora + 0.13, 0.16);
            } else {
                tocarNota(950, agora, 0.13);
            }
        } catch (err) {
            console.warn('Áudio indisponível:', err);
        }
    }

    function pulsarScannerVisual(tipo = 'ok') {
        const box = document.querySelector('#coleta-passo-scanner .scanner-box');
        const linha = document.getElementById('m-laser-guide-preciso');
        if (box) {
            box.classList.remove('scan-ok', 'scan-warn');
            void box.offsetWidth;
            box.classList.add(tipo === 'warn' ? 'scan-warn' : 'scan-ok');
            setTimeout(() => box.classList.remove('scan-ok', 'scan-warn'), 650);
        }
        if (linha) {
            linha.style.background = tipo === 'warn' ? '#f59e0b' : '#22c55e';
            linha.style.boxShadow = tipo === 'warn' ? '0 0 8px rgba(245,158,11,0.95)' : '0 0 8px rgba(34,197,94,0.95)';
            setTimeout(() => {
                linha.style.background = '#f26522';
                linha.style.boxShadow = '0 0 6px rgba(242,101,34,0.9)';
            }, 600);
        }
    }

    function validarPadraoEquipamentoMobile(prodDescRaw, macRaw, serieRaw) {
        const avisos = [];
        const desc = String(prodDescRaw || '').toUpperCase();
        const mac = String(macRaw || '').trim().toUpperCase();
        const serie = String(serieRaw || '').trim().toUpperCase();

        const isOnu = desc.includes('ONU') || desc.includes('GPON');
        const isMesh = desc.includes('ROTEADOR') || desc.includes('MESH');
        const isAntena = desc.includes('ANTENA') || desc.includes('UBIQUITI') || desc.includes('BEAM');

        if (mac) {
            const macLimpo = mac.replace(/[:\-\s]/g, '');
            if (macLimpo.length !== 12) {
                avisos.push(`MAC com ${macLimpo.length} dígitos (padrão: 12)`);
            } else if (isOnu) {
                const temPrefixoOnu = macLimpo.startsWith('ZTEG') || macLimpo.startsWith('ZICG');
                if (!temPrefixoOnu) {
                    avisos.push('MAC não começa com ZTEG/ZICG (verifique se não bipou o Nº de Série)');
                } else if (/[^0-9A-F]/.test(macLimpo.slice(4))) {
                    avisos.push('MAC contém caracteres fora de 0-9/A-F');
                }
            } else if (isMesh) {
                if (macLimpo.startsWith('ZTE')) {
                    avisos.push('MAC começa com ZTE (em Mesh isso costuma ser o Nº de Série)');
                } else if (/[^0-9A-F]/.test(macLimpo)) {
                    avisos.push('MAC contém caracteres fora do hexadecimal');
                }
            } else if (isAntena && /[^0-9A-F]/.test(macLimpo)) {
                avisos.push('MAC contém caracteres fora do hexadecimal');
            }
        }

        if (serie) {
            const serieLimpo = serie.replace(/[:\-\s]/g, '');
            if (isOnu) {
                if (serieLimpo.startsWith('ZTEG') || serieLimpo.startsWith('ZICG')) {
                    avisos.push('Série começa com ZTEG/ZICG (verifique se não bipou o MAC)');
                } else if (serieLimpo.length !== 12) {
                    avisos.push(`Série com ${serieLimpo.length} dígitos (padrão ONU: 12)`);
                } else if (/[^0-9A-F]/.test(serieLimpo)) {
                    avisos.push('Série contém caracteres fora de 0-9/A-F');
                }
            } else if (isMesh) {
                if (serieLimpo.length !== 15) {
                    avisos.push(`Série com ${serieLimpo.length} dígitos (padrão Mesh: 15)`);
                } else if (!serieLimpo.startsWith('ZTE')) {
                    avisos.push('Série de Mesh normalmente inicia com ZTE');
                }
            }
        }

        return avisos;
    }

    function focarAreaCamera() {
        const alvo = document.getElementById('qr-reader') || document.getElementById('coleta-passo-scanner');
        if (!alvo) return;
        setTimeout(() => {
            alvo.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        }, 180);
    }

    // ================= CONTROLE DE CÂMERA (SELETOR DE LENTE, FOCO, ZOOM E LANTERNA) =================
    function atualizarBotaoLanterna() {
        const btn = document.getElementById('btn-lanterna-camera');
        if (!btn) return;
        btn.style.opacity = suportaLanterna ? '1' : '0.45';
        btn.style.background = lanternaAtiva ? '#fef3c7' : '#f8fafc';
        btn.style.borderColor = lanternaAtiva ? '#f59e0b' : '#cbd5e1';
        btn.style.color = lanternaAtiva ? '#b45309' : '#0f172a';
    }

    function garantirControlesCamera() {
        const reader = document.getElementById('qr-reader');
        if (!reader || document.getElementById('m-camera-controls')) return;

        const bar = document.createElement('div');
        bar.id = 'm-camera-controls';
        bar.style.cssText = 'display:flex; align-items:center; gap:6px; margin-bottom:8px;';
        bar.innerHTML = `
            <select id="col-select-camera" style="flex:1; min-width:0; padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; background:#fff; color:#1e293b; font-size:0.78rem; font-weight:600;">
                <option value="">Carregando câmeras...</option>
            </select>
            <button type="button" id="btn-lanterna-camera" title="Lanterna (Flash)" style="padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc; color:#0f172a; font-size:0.78rem; font-weight:700; display:flex; align-items:center; justify-content:center; cursor:pointer;">
                <i data-lucide="flashlight" style="width:15px; height:15px;"></i>
            </button>
            <button type="button" id="btn-zoom-camera" title="Alternar Zoom" style="padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc; color:#0f172a; font-size:0.78rem; font-weight:700; white-space:nowrap; display:flex; align-items:center; gap:4px; cursor:pointer;">
                <i data-lucide="zoom-in" style="width:14px; height:14px;"></i>
                <span id="lbl-zoom-camera">${zoomAtual}x</span>
            </button>
        `;

        // Insere fora do wrapper relativo da câmera para não deslocar a linha guia
        const parent = reader.parentNode;
        if (parent && parent.id !== 'coleta-passo-scanner' && parent.parentNode) {
            parent.parentNode.insertBefore(bar, parent);
        } else {
            parent.insertBefore(bar, reader);
        }

        if (window.lucide) lucide.createIcons();

        document.getElementById('col-select-camera')?.addEventListener('change', async (e) => {
            const novoId = e.target.value;
            if (!novoId) return;
            cameraSelecionadaId = novoId;
            localStorage.setItem('cnx_mobile_camera_id', novoId);
            await pararScanner();
            await iniciarScanner();
            mostrarToast('Lente alterada!', 'info', 1400);
        });

        document.getElementById('btn-zoom-camera')?.addEventListener('click', async () => {
            const idx = NIVEIS_ZOOM.indexOf(zoomAtual);
            zoomAtual = NIVEIS_ZOOM[(idx + 1) % NIVEIS_ZOOM.length];
            localStorage.setItem('cnx_mobile_camera_zoom', String(zoomAtual));
            const lbl = document.getElementById('lbl-zoom-camera');
            if (lbl) lbl.innerText = `${zoomAtual}x`;
            await aplicarAjustesLente();
        });

        document.getElementById('btn-lanterna-camera')?.addEventListener('click', async () => {
            if (!suportaLanterna) {
                mostrarToast('Lanterna não suportada nesta lente.', 'info', 1600);
                return;
            }
            lanternaAtiva = !lanternaAtiva;
            await aplicarAjustesLente();
            atualizarBotaoLanterna();
        });

        // Toque na área da câmera tenta refocar
        reader.addEventListener('click', async () => {
            if (!scannerAtivo) return;
            await aplicarAjustesLente();
        });
    }

    function nomeAmigavelCamera(cam, idx) {
        const label = (cam.label || '').trim();
        if (!label) return `Câmera ${idx + 1}`;
        const lower = label.toLowerCase();
        const isFront = lower.includes('front') || lower.includes('user') || lower.includes('frontal');
        const isWide = lower.includes('wide') || lower.includes('0.5') || lower.includes('ultra');
        const isMacro = lower.includes('macro');
        const isTele = lower.includes('tele');

        let prefixo = isFront ? 'Frontal' : 'Traseira';
        if (isWide) prefixo += ' (Ultrawide)';
        else if (isMacro) prefixo += ' (Macro)';
        else if (isTele) prefixo += ' (Tele)';

        return `${prefixo} #${idx + 1} - ${label}`;
    }

    function escolherMelhorCameraPadrao(lista) {
        if (!lista || lista.length === 0) return '';
        if (cameraSelecionadaId && lista.some(c => c.id === cameraSelecionadaId)) {
            return cameraSelecionadaId;
        }

        const traseiras = lista.filter(c => {
            const l = (c.label || '').toLowerCase();
            return l.includes('back') || l.includes('rear') || l.includes('environment') || l.includes('traseira');
        });

        const candidatas = traseiras.length > 0 ? traseiras : lista;

        // Evita ultrawide / macro na escolha automática inicial
        const principal = candidatas.find(c => {
            const l = (c.label || '').toLowerCase();
            return !l.includes('ultra') && !l.includes('0.5') && !l.includes('macro') && !l.includes('wide');
        });

        return (principal || candidatas[0]).id;
    }

    async function atualizarListaCameras() {
        garantirControlesCamera();
        const select = document.getElementById('col-select-camera');
        if (typeof Html5Qrcode === 'undefined' || !select) return;

        try {
            const lista = await Html5Qrcode.getCameras();
            camerasDisponiveis = lista || [];

            if (camerasDisponiveis.length === 0) {
                select.innerHTML = '<option value="">Nenhuma câmera encontrada</option>';
                return;
            }

            cameraSelecionadaId = escolherMelhorCameraPadrao(camerasDisponiveis);
            localStorage.setItem('cnx_mobile_camera_id', cameraSelecionadaId);

            select.innerHTML = camerasDisponiveis.map((cam, idx) =>
                `<option value="${cam.id}" ${cam.id === cameraSelecionadaId ? 'selected' : ''}>${nomeAmigavelCamera(cam, idx)}</option>`
            ).join('');
        } catch (err) {
            console.warn('Não foi possível listar as câmeras:', err);
        }
    }

    async function aplicarAjustesLente() {
        if (!html5QrCode || !scannerAtivo) return;
        try {
            const caps = typeof html5QrCode.getRunningTrackCapabilities === 'function'
                ? html5QrCode.getRunningTrackCapabilities()
                : null;

            const advanced = [];

            if (caps?.focusMode && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
                advanced.push({ focusMode: 'continuous' });
            }

            suportaLanterna = Boolean(caps?.torch);
            if (suportaLanterna) {
                advanced.push({ torch: lanternaAtiva });
            } else {
                lanternaAtiva = false;
            }
            atualizarBotaoLanterna();

            const btnZoom = document.getElementById('btn-zoom-camera');
            if (caps?.zoom) {
                const minZ = caps.zoom.min ?? 1;
                const maxZ = caps.zoom.max ?? 1;
                const alvo = Math.min(Math.max(zoomAtual, minZ), maxZ);
                advanced.push({ zoom: alvo });
                if (btnZoom) btnZoom.style.opacity = '1';
            } else if (btnZoom) {
                btnZoom.style.opacity = '0.5';
            }

            if (advanced.length > 0 && typeof html5QrCode.applyVideoConstraints === 'function') {
                await html5QrCode.applyVideoConstraints({ advanced });
            }
        } catch (err) {
            console.warn('Ajuste de foco/zoom/lanterna não suportado nesta lente:', err);
        }
    }

    // ================= CONTROLE DE MODAIS E BOTÃO VOLTAR (HISTORY API) =================
    let guardaHistoricoArmada = false;

    function armarGuardaHistorico() {
        if (!window.history.state || !window.history.state.guard) {
            window.history.pushState({ app: 'smart-cnx', view: viewAtual, guard: true, ts: Date.now() }, '');
        }
        guardaHistoricoArmada = true;
    }

    window.history.replaceState({ app: 'smart-cnx', view: 'home', base: true }, '');
    armarGuardaHistorico();

    // Rearma a guarda após o primeiro gesto real do usuário (evita o bloqueio do Android/Chrome)
    const ativarGuardaPorGesto = () => {
        if (!window.history.state?.guard) {
            armarGuardaHistorico();
        }
    };
    document.addEventListener('pointerdown', ativarGuardaPorGesto, { passive: true });
    document.addEventListener('touchstart', ativarGuardaPorGesto, { passive: true });
    document.addEventListener('click', ativarGuardaPorGesto, { passive: true });

    function abrirModal(id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.add('show');
        if (!pilhaModais.includes(id)) pilhaModais.push(id);
        window.history.pushState({ app: 'smart-cnx', modal: id, guard: true, ts: Date.now() }, '');
        if (window.lucide) lucide.createIcons();
    }

    function fecharModalSilencioso(id) {
        document.getElementById(id)?.classList.remove('show');
        pilhaModais = pilhaModais.filter(m => m !== id);
    }

    async function tentarFecharModal(id) {
        if (id === 'modal-req-form' && reqFormSujo) {
            const conf = await mConfirm('Descartar Alterações', 'Existem dados não salvos nesta requisição. Deseja sair mesmo assim?', 'Sair');
            if (!conf) return false;
            reqFormSujo = false;
        }
        fecharModalSilencioso(id);
        return true;
    }

    let voltarEmAndamento = false;

    function coletaTemDadosPreenchidos() {
        const almox = document.getElementById('col-almoxarifado')?.value;
        const almoxDest = document.getElementById('col-almoxarifado-destino')?.value;
        const prod = document.getElementById('col-produto')?.value;
        const manual = document.getElementById('col-input-manual')?.value.trim();
        return Boolean(almox || almoxDest || prod || confAlmoxId || confAlmoxDestinoId || loteMac.length > 0 || macTemp || manual);
    }

    async function limparEstadoColeta() {
        await pararScanner();
        loteMac = [];
        renderizarLote();
        confAlmoxId = null;
        confAlmoxNome = '';
        confAlmoxDestinoId = null;
        confAlmoxDestinoNome = '';
        modeloSelecionado = null;
        macTemp = '';
        setPickerValue('col-almoxarifado', 'lbl-pick-col-almox', '', '', 'Toque para buscar origem...');
        setPickerValue('col-almoxarifado-destino', 'lbl-pick-col-almox-destino', '', '', 'Toque para buscar destino...');
        setPickerValue('col-produto', 'lbl-pick-col-prod', '', '', 'Toque para buscar produto...');
        const inpManual = document.getElementById('col-input-manual');
        if (inpManual) inpManual.value = '';
        const stepAtiva = document.getElementById('coleta-step-ativa');
        const stepSetup = document.getElementById('coleta-step-setup');
        if (stepAtiva) stepAtiva.style.display = 'none';
        if (stepSetup) stepSetup.style.display = 'block';
    }

    function contaTemDadosPreenchidos() {
        const s1 = document.getElementById('m-nova-senha')?.value.trim() || '';
        const s2 = document.getElementById('m-confirma-senha')?.value.trim() || '';
        return Boolean(s1 || s2);
    }

    function limparEstadoConta() {
        const s1 = document.getElementById('m-nova-senha');
        const s2 = document.getElementById('m-confirma-senha');
        if (s1) s1.value = '';
        if (s2) s2.value = '';
    }

    function atualizarRodapePorView(view) {
        const footer = document.querySelector('.m-footer');
        if (!footer) return;
        footer.classList.toggle('compact', view !== 'home');
    }

    async function navegarParaView(novaView, registrarHistorico = true) {
        if (novaView === viewAtual) return true;

        if (novaView === 'coleta' && !temPermissaoMobile('coleta_mac')) {
            await mAlert('Acesso Negado', 'Você não tem permissão para acessar a Coleta de MAC no mobile.');
            return false;
        }
        if (novaView === 'requisicoes' && !temPermissaoMobile('requisicoes')) {
            await mAlert('Acesso Negado', 'Você não tem permissão para acessar Requisições no mobile.');
            return false;
        }

        if (viewAtual === 'coleta' && coletaTemDadosPreenchidos()) {
            const msg = loteMac.length > 0
                ? `Existem <strong>${loteMac.length} equipamento(s)</strong> no lote atual ainda não enviados. Deseja sair e descartar os dados?`
                : 'Existem dados preenchidos nesta coleta. Deseja sair e descartá-los?';
            const conf = await mConfirm('Descartar Coleta', msg, 'Sair');
            if (!conf) return false;
            await limparEstadoColeta();
        } else if (viewAtual === 'coleta') {
            await limparEstadoColeta();
        }

        if (viewAtual === 'conta' && contaTemDadosPreenchidos()) {
            const conf = await mConfirm(
                'Descartar Alterações',
                'Existem alterações de senha não salvas na sua conta. Deseja sair e descartá-las?',
                'Sair'
            );
            if (!conf) return false;
            limparEstadoConta();
        }

        viewAtual = novaView;
        document.querySelectorAll('.m-view').forEach(v => {
            v.classList.toggle('active', v.id === `view-${novaView}`);
        });

        atualizarRodapePorView(novaView);

        if (registrarHistorico && novaView !== 'home') {
            window.history.pushState({ app: 'smart-cnx', view: novaView, guard: true, ts: Date.now() }, '');
        }

        if (novaView === 'coleta' && almoxarifadosPermitidos.length === 1) {
            const unico = almoxarifadosPermitidos[0];
            const desc = `${fmtCod(unico.codigo)} - ${unico.descricao}`;
            if (!document.getElementById('col-almoxarifado').value) {
                setPickerValue('col-almoxarifado', 'lbl-pick-col-almox', unico.id, desc, 'Toque para buscar origem...');
                setPickerValue('col-almoxarifado-destino', 'lbl-pick-col-almox-destino', unico.id, desc, 'Toque para buscar destino...');
            }
        }

        if (novaView === 'requisicoes') carregarRequisicoesMobile();
        if (window.lucide) lucide.createIcons();
        return true;
    }

    async function acionarVoltar(origemPopstate = false) {
        // Garante imediatamente uma entrada de guarda no histórico antes de qualquer await
        if (origemPopstate) {
            window.history.pushState({ app: 'smart-cnx', view: viewAtual, guard: true, ts: Date.now() }, '');
        }

        if (popupAberto || voltarEmAndamento) return;

        voltarEmAndamento = true;
        try {
            if (pilhaModais.length > 0) {
                const topo = pilhaModais[pilhaModais.length - 1];
                await tentarFecharModal(topo);
                return;
            }

            if (viewAtual === 'coleta') {
                const stepAtiva = document.getElementById('coleta-step-ativa');
                const stepSetup = document.getElementById('coleta-step-setup');
                const passoScan = document.getElementById('coleta-passo-scanner');

                if (stepAtiva.style.display !== 'none' && passoScan.style.display !== 'none') {
                    const manual = document.getElementById('col-input-manual')?.value.trim();
                    if (loteMac.length > 0 || macTemp || manual) {
                        const msg = loteMac.length > 0
                            ? `Existem <strong>${loteMac.length} equipamento(s)</strong> no lote atual. Deseja pausar a câmera e voltar para a seleção de modelo?`
                            : 'Existe um código em andamento nesta leitura. Deseja voltar para a seleção de modelo?';
                        const conf = await mConfirm('Sair da Câmera', msg, 'Voltar');
                        if (!conf) return;
                    }
                    macTemp = '';
                    mostrarPassoModelo();
                    return;
                }

                if (stepAtiva.style.display !== 'none') {
                    const conf = await mConfirm(
                        'Voltar para Almoxarifado',
                        loteMac.length > 0
                            ? `Existem <strong>${loteMac.length} equipamento(s)</strong> no lote atual. Deseja voltar e descartar esta conferência?`
                            : 'Deseja voltar para a seleção de almoxarifado?',
                        'Voltar'
                    );
                    if (!conf) return;
                    await pararScanner();
                    loteMac = [];
                    renderizarLote();
                    modeloSelecionado = null;
                    macTemp = '';
                    setPickerValue('col-produto', 'lbl-pick-col-prod', '', '', 'Toque para buscar produto...');
                    stepAtiva.style.display = 'none';
                    stepSetup.style.display = 'block';
                    return;
                }

                if (coletaTemDadosPreenchidos()) {
                    const conf = await mConfirm(
                        'Descartar Coleta',
                        'Existem dados preenchidos nesta coleta. Deseja sair e descartá-los?',
                        'Sair'
                    );
                    if (!conf) return;
                }
                await limparEstadoColeta();
                viewAtual = 'home';
                document.querySelectorAll('.m-view').forEach(v => v.classList.toggle('active', v.id === 'view-home'));
                atualizarRodapePorView('home');
                return;
            }

            if (viewAtual !== 'home') {
                await navegarParaView('home', false);
                return;
            }

            const confirmarSaida = await mConfirm(
                'Sair do Aplicativo',
                'Deseja realmente sair e encerrar sua sessão no Smart CNX?',
                'Sair'
            );
            if (confirmarSaida) {
                await executarLogoutMobile();
            }
        } finally {
            voltarEmAndamento = false;
        }
    }

    window.addEventListener('popstate', () => acionarVoltar(true));

    // ================= MODAL SELETOR EM TABELA (ALMOXARIFADOS E PRODUTOS) =================
    function setPickerValue(inputId, labelId, valor, texto, placeholder) {
        const inp = document.getElementById(inputId);
        const lbl = document.getElementById(labelId);
        if (inp) inp.value = valor || '';
        if (lbl) {
            if (valor && texto) {
                lbl.innerText = texto;
                lbl.classList.remove('m-picker-placeholder');
            } else {
                lbl.innerText = placeholder;
                lbl.classList.add('m-picker-placeholder');
            }
        }
    }

    function renderizarTabelaSeletor(filtro = '') {
        const tbody = document.getElementById('seletor-tbody');
        if (!tbody) return;

        const termo = filtro.trim().toLowerCase();
        const filtrados = termo
            ? seletorListaAtual.filter(item =>
                `${item.codigo || ''} ${fmtCod(item.codigo)} ${item.descricao || ''}`.toLowerCase().includes(termo)
            )
            : seletorListaAtual;

        if (filtrados.length === 0) {
            tbody.innerHTML = `<tr><td colspan="2" style="text-align:center; padding:24px; color:#94a3b8;">Nenhum registro encontrado.</td></tr>`;
            return;
        }

        const exibidos = filtrados.slice(0, 150);
        tbody.innerHTML = exibidos.map(item => `
            <tr data-id="${item.id}">
                <td>${fmtCod(item.codigo)}</td>
                <td>${item.descricao || '-'}</td>
            </tr>
        `).join('');

        tbody.querySelectorAll('tr[data-id]').forEach(tr => {
            tr.addEventListener('click', () => {
                const escolhido = seletorListaAtual.find(i => String(i.id) === String(tr.dataset.id));
                fecharModalSilencioso('modal-seletor');
                if (escolhido && seletorCallback) seletorCallback(escolhido);
            });
        });
    }

    function abrirSeletor(titulo, lista, callback) {
        seletorListaAtual = lista || [];
        seletorCallback = callback;

        document.getElementById('seletor-titulo').innerText = titulo;
        const inputBusca = document.getElementById('seletor-input-busca');
        inputBusca.value = '';
        renderizarTabelaSeletor('');
        abrirModal('modal-seletor');
        setTimeout(() => inputBusca.focus(), 120);
    }

    document.getElementById('seletor-input-busca')?.addEventListener('input', (e) => {
        renderizarTabelaSeletor(e.target.value);
    });

    document.getElementById('btn-fechar-seletor')?.addEventListener('click', () => {
        fecharModalSilencioso('modal-seletor');
    });

    // ================= REGISTRO DE EVENTOS DA INTERFACE =================
    document.getElementById('btn-abrir-sobre')?.addEventListener('click', () => abrirModal('modal-sobre-mobile'));
    document.getElementById('btn-abrir-menu-header')?.addEventListener('click', () => abrirModal('modal-menu-header'));
    document.getElementById('btn-footer-conta')?.addEventListener('click', () => navegarParaView('conta'));
    document.getElementById('btn-fab-acoes')?.addEventListener('click', () => abrirModal('modal-fab-menu'));

    // Menu 3 riscos (cabeçalho)
    document.getElementById('btn-menu-home')?.addEventListener('click', () => {
        fecharModalSilencioso('modal-menu-header');
        navegarParaView('home');
    });
    document.getElementById('btn-menu-coleta')?.addEventListener('click', () => {
        fecharModalSilencioso('modal-menu-header');
        navegarParaView('coleta');
    });
    document.getElementById('btn-menu-req')?.addEventListener('click', () => {
        fecharModalSilencioso('modal-menu-header');
        navegarParaView('requisicoes');
    });
    document.getElementById('btn-menu-conta')?.addEventListener('click', () => {
        fecharModalSilencioso('modal-menu-header');
        navegarParaView('conta');
    });

    // Botões Voltar
    document.getElementById('btn-voltar-coleta')?.addEventListener('click', () => acionarVoltar());
    document.getElementById('btn-voltar-req')?.addEventListener('click', () => acionarVoltar());
    document.getElementById('btn-voltar-conta')?.addEventListener('click', () => acionarVoltar());

    // Botão Redondo (+) -> Atalhos diretos
    document.getElementById('btn-fab-coleta')?.addEventListener('click', () => {
        fecharModalSilencioso('modal-fab-menu');
        navegarParaView('coleta');
    });
    document.getElementById('btn-fab-nova-req')?.addEventListener('click', () => {
        fecharModalSilencioso('modal-fab-menu');
        abrirFormNovaRequisicao();
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => fecharModalSilencioso(btn.dataset.close));
    });

    document.getElementById('btn-fechar-req-form')?.addEventListener('click', () => tentarFecharModal('modal-req-form'));
    document.getElementById('btn-cancelar-req-form')?.addEventListener('click', () => tentarFecharModal('modal-req-form'));
    document.getElementById('req-obs')?.addEventListener('input', () => { reqFormSujo = true; });

    // Abas do Modal de Requisição
    function mudarAbaReqForm(tabName) {
        document.querySelectorAll('[data-req-tab]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.reqTab === tabName);
        });
        document.querySelectorAll('#modal-req-form .m-tab-pane').forEach(pane => {
            pane.classList.toggle('active', pane.id === `req-tab-${tabName}`);
        });
    }

    document.querySelectorAll('[data-req-tab]').forEach(btn => {
        btn.addEventListener('click', () => mudarAbaReqForm(btn.dataset.reqTab));
    });

    // Pickers de Coleta de MAC (somente almoxarifados vinculados/liberados ao usuário)
    document.getElementById('btn-pick-col-almox')?.addEventListener('click', () => {
        if (almoxarifadosPermitidos.length === 0) {
            mAlert('Atenção', 'Nenhum almoxarifado vinculado ao seu usuário.');
            return;
        }
        abrirSeletor('Almoxarifado de Origem', almoxarifadosPermitidos, (item) => {
            const desc = `${fmtCod(item.codigo)} - ${item.descricao}`;
            setPickerValue('col-almoxarifado', 'lbl-pick-col-almox', item.id, desc, 'Toque para buscar origem...');
            // Define o destino igual à origem por padrão (mantendo livre para edição)
            setPickerValue('col-almoxarifado-destino', 'lbl-pick-col-almox-destino', item.id, desc, 'Toque para buscar destino...');
        });
    });

    document.getElementById('btn-pick-col-almox-destino')?.addEventListener('click', () => {
        if (almoxarifadosPermitidos.length === 0) {
            mAlert('Atenção', 'Nenhum almoxarifado vinculado ao seu usuário.');
            return;
        }
        abrirSeletor('Almoxarifado de Destino', almoxarifadosPermitidos, (item) => {
            setPickerValue('col-almoxarifado-destino', 'lbl-pick-col-almox-destino', item.id, `${fmtCod(item.codigo)} - ${item.descricao}`, 'Toque para buscar destino...');
        });
    });

    document.getElementById('btn-pick-col-prod')?.addEventListener('click', () => {
        const somenteProdutos = produtosCache.filter(
            p => String(p.tipo || '').trim().toLowerCase() === 'produto'
        );
        abrirSeletor('Selecionar Modelo / Produto', somenteProdutos, (item) => {
            setPickerValue('col-produto', 'lbl-pick-col-prod', item.id, `${fmtCod(item.codigo)} - ${item.descricao}`, 'Toque para buscar produto...');
        });
    });

    // Pickers de Requisição (somente almoxarifados vinculados/liberados ao usuário)
    document.getElementById('btn-pick-req-sol')?.addEventListener('click', () => {
        if (almoxarifadosPermitidos.length === 0) {
            mAlert('Atenção', 'Nenhum almoxarifado vinculado ao seu usuário.');
            return;
        }

        abrirSeletor('Almoxarifado Solicitante', almoxarifadosPermitidos, (item) => {
            setPickerValue('req-almox-sol', 'lbl-pick-req-sol', item.id, `${fmtCod(item.codigo)} - ${item.descricao}`, 'Toque para buscar solicitante...');
            reqFormSujo = true;

            if (item.almoxarifado_abastecedor_id) {
                const abast = todosAlmoxarifados.find(a => a.id === item.almoxarifado_abastecedor_id);
                if (abast) {
                    setPickerValue('req-almox-abast', 'lbl-pick-req-abast', abast.id, `${fmtCod(abast.codigo)} - ${abast.descricao}`, 'Toque para buscar abastecedor...');
                }
            }
        });
    });

    document.getElementById('btn-pick-req-abast')?.addEventListener('click', () => {
        if (almoxarifadosPermitidos.length === 0) {
            mAlert('Atenção', 'Nenhum almoxarifado vinculado ao seu usuário.');
            return;
        }
        abrirSeletor('Almoxarifado Abastecedor', almoxarifadosPermitidos, (item) => {
            setPickerValue('req-almox-abast', 'lbl-pick-req-abast', item.id, `${fmtCod(item.codigo)} - ${item.descricao}`, 'Toque para buscar abastecedor...');
            reqFormSujo = true;
        });
    });

    document.getElementById('btn-pick-req-prod')?.addEventListener('click', () => {
        const somenteConsumo = produtosCache.filter(
            p => String(p.tipo || '').trim().toLowerCase() === 'consumo'
        );
        abrirSeletor('Selecionar Produto (Consumo)', somenteConsumo, (item) => {
            const texto = `${fmtCod(item.codigo)} - ${item.descricao}`;
            setPickerValue('req-item-prod', 'lbl-pick-req-prod', item.id, texto, 'Toque para buscar produto...');
            const inpNome = document.getElementById('req-item-prod-nome');
            if (inpNome) inpNome.value = texto;
        });
    });

    // ================= AUTENTICAÇÃO E CARGA INICIAL =================
    async function inicializar() {
        try {
            if (!window.db) throw new Error('Conexão com o banco de dados não inicializada.');

            const { data: { session } } = await window.db.auth.getSession();
            if (!session) {
                window.location.replace('../index.html');
                return;
            }

            const { data: user, error: userErr } = await window.db
                .from('usuarios')
                .select('id, nome_completo, email, avatar_url, acesso_todos_almoxarifados, permissoes, cargos(nome, permissoes)')
                .eq('id', session.user.id)
                .single();

            if (userErr || !user) {
                window.location.replace('../index.html');
                return;
            }

            usuario = user;
            isAdmin = usuario.cargos?.nome?.toUpperCase() === 'ADMINISTRADOR';

            const permsCargoMobile = (usuario.cargos?.permissoes?.mobile && typeof usuario.cargos.permissoes.mobile === 'object')
                ? usuario.cargos.permissoes.mobile
                : {};
            const permsUserMobile = (usuario.permissoes?.mobile && typeof usuario.permissoes.mobile === 'object')
                ? usuario.permissoes.mobile
                : {};

            permissoesMobile = {
                ...permsCargoMobile,
                ...permsUserMobile
            };

            if (!isAdmin && !permissoesMobile.acessar) {
                await mAlert('Acesso Negado', 'Seu usuário não possui permissão para acessar o Aplicativo Mobile.');
                window.location.replace('../index.html');
                return;
            }

            injetarCardFeedbackContaMobile();
            preencherPerfil();
            carregarVersao();
            aplicarPermissoesInterfaceMobile();

            const [resAlmox, resVinc, resProds] = await Promise.all([
                window.db.from('almoxarifados').select('id, codigo, descricao, almoxarifado_abastecedor_id').eq('status', 'ATIVO').order('descricao'),
                window.db.from('usuario_almoxarifados').select('almoxarifado_id').eq('usuario_id', usuario.id),
                window.db.from('produtos').select('id, codigo, descricao, tipo').eq('status', 'ATIVO').order('descricao')
            ]);

            todosAlmoxarifados = resAlmox.data || [];
            produtosCache = resProds.data || [];

            almoxMap = {};
            todosAlmoxarifados.forEach(a => {
                almoxMap[a.id] = `${fmtCod(a.codigo)} - ${a.descricao}`;
            });

            if (isAdmin || usuario.acesso_todos_almoxarifados) {
                almoxarifadosPermitidos = [...todosAlmoxarifados];
            } else {
                const idsVinc = (resVinc.data || []).map(v => String(v.almoxarifado_id));
                almoxarifadosPermitidos = todosAlmoxarifados.filter(a => idsVinc.includes(String(a.id)));
            }

            if (almoxarifadosPermitidos.length === 1) {
                const unico = almoxarifadosPermitidos[0];
                const desc = `${fmtCod(unico.codigo)} - ${unico.descricao}`;
                setPickerValue('col-almoxarifado', 'lbl-pick-col-almox', unico.id, desc, 'Toque para buscar origem...');
                setPickerValue('col-almoxarifado-destino', 'lbl-pick-col-almox-destino', unico.id, desc, 'Toque para buscar destino...');
            }
        } catch (err) {
            console.error('Erro na inicialização mobile:', err);
            mAlert('Erro de Conexão', 'Não foi possível carregar os dados iniciais. Verifique sua internet e recarregue.');
        }
    }

    function preencherPerfil() {
        document.getElementById('m-footer-nome').innerText = usuario.nome_completo || '-';
        document.getElementById('m-footer-cargo').innerText = usuario.cargos?.nome || 'Colaborador';

        document.getElementById('m-conta-nome').innerText = usuario.nome_completo || '-';
        document.getElementById('m-conta-email').innerText = usuario.email || '-';
        document.getElementById('m-conta-cargo').innerText = usuario.cargos?.nome || 'Colaborador';

        if (usuario.avatar_url) {
            const imgHtml = `<img src="${usuario.avatar_url}" alt="Avatar">`;
            document.getElementById('m-footer-avatar').innerHTML = imgHtml;
            document.getElementById('m-conta-avatar').innerHTML = imgHtml;
        }
    }

    async function carregarVersao() {
        try {
            const res = await fetch(`../version.json?v=${Date.now()}`);
            if (!res.ok) return;
            const info = await res.json();
            if (info.versao) document.getElementById('m-sobre-versao').innerText = info.versao;
            if (info.data) document.getElementById('m-sobre-data').innerText = info.data;
        } catch {}
    }

    // ================= COLETA DE MAC EM LOTE =================
    document.getElementById('btn-iniciar-conferencia')?.addEventListener('click', () => {
        const almoxId = document.getElementById('col-almoxarifado').value;
        const almoxDestId = document.getElementById('col-almoxarifado-destino').value;
        if (!almoxId || !almoxDestId) {
            mAlert('Atenção', 'Selecione o almoxarifado de origem e o de destino antes de iniciar.');
            return;
        }
        if (!almoxarifadoPermitido(almoxId) || !almoxarifadoPermitido(almoxDestId)) {
            mAlert('Acesso Negado', 'Você só pode selecionar almoxarifados liberados para o seu usuário.');
            return;
        }
        confAlmoxId = almoxId;
        confAlmoxNome = almoxMap[almoxId] || document.getElementById('lbl-pick-col-almox').innerText;
        confAlmoxDestinoId = almoxDestId;
        confAlmoxDestinoNome = almoxMap[almoxDestId] || document.getElementById('lbl-pick-col-almox-destino').innerText;
        confTipo = document.getElementById('col-tipo').value || 'Estoque';

        document.getElementById('lbl-conf-almox').innerText = `Origem: ${confAlmoxNome}`;
        const lblDest = document.getElementById('lbl-conf-almox-destino');
        if (lblDest) lblDest.innerText = `Destino: ${confAlmoxDestinoNome}`;
        document.getElementById('lbl-conf-tipo').innerText = confTipo.toUpperCase();

        document.getElementById('coleta-step-setup').style.display = 'none';
        document.getElementById('coleta-step-ativa').style.display = 'flex';
        mostrarPassoModelo();
    });

    document.getElementById('btn-trocar-almox')?.addEventListener('click', async () => {
        if (loteMac.length > 0) {
            const conf = await mConfirm('Trocar Almoxarifado', 'Existem equipamentos no lote atual. Deseja descartar o lote e trocar de almoxarifado?');
            if (!conf) return;
            loteMac = [];
            renderizarLote();
        }
        await pararScanner();
        document.getElementById('coleta-step-ativa').style.display = 'none';
        document.getElementById('coleta-step-setup').style.display = 'block';
    });

    function mostrarPassoModelo() {
        pararScanner();
        document.getElementById('coleta-passo-modelo').style.display = 'block';
        document.getElementById('coleta-passo-scanner').style.display = 'none';
    }

    document.getElementById('btn-confirmar-modelo')?.addEventListener('click', () => {
        const prodId = document.getElementById('col-produto').value;
        if (!prodId) {
            mAlert('Atenção', 'Selecione o modelo da ONU antes de avançar.');
            return;
        }
        modeloSelecionado = {
            id: prodId,
            nome: document.getElementById('lbl-pick-col-prod').innerText
        };
        document.getElementById('lbl-modelo-atual').innerText = modeloSelecionado.nome;
        iniciarEtapaScan('MAC');
    });

    document.getElementById('btn-mudar-modelo')?.addEventListener('click', mostrarPassoModelo);
    document.getElementById('btn-voltar-passo-scan')?.addEventListener('click', () => iniciarEtapaScan('MAC'));

    async function iniciarEtapaScan(etapa) {
        etapaScan = etapa;
        document.getElementById('coleta-passo-modelo').style.display = 'none';
        document.getElementById('coleta-passo-scanner').style.display = 'block';
        document.getElementById('col-input-manual').value = '';

        if (etapa === 'MAC') {
            macTemp = '';
            document.getElementById('lbl-scan-badge').innerText = 'PASSO 2 DE 3';
            document.getElementById('lbl-scan-titulo').innerText = 'Leia o MAC (GPON) da ONU';
            document.getElementById('lbl-scan-sub').innerText = 'Direcione a linha laranja sobre o código de barras do MAC (GPON).';
            document.getElementById('lbl-mac-capturado-box').style.display = 'none';
            document.getElementById('btn-voltar-passo-scan').style.display = 'none';
        } else {
            document.getElementById('lbl-scan-badge').innerText = 'PASSO 3 DE 3';
            document.getElementById('lbl-scan-titulo').innerText = 'Leia o Nº de Série da ONU';
            document.getElementById('lbl-scan-sub').innerText = 'Direcione a linha laranja sobre o código de barras do Nº de Série.';
            document.getElementById('lbl-mac-capturado').innerText = macTemp;
            document.getElementById('lbl-mac-capturado-box').style.display = 'flex';
            document.getElementById('btn-voltar-passo-scan').style.display = 'flex';
        }

        focarAreaCamera();
        await iniciarScanner();
    }

    async function iniciarScanner() {
        if (scannerAtivo || typeof Html5Qrcode === 'undefined') return;
        try {
            garantirControlesCamera();
            if (camerasDisponiveis.length === 0) {
                await atualizarListaCameras();
            }

            if (!html5QrCode) {
                // Foca em códigos de barras 1D + ativa BarcodeDetector nativo (muito mais rápido no Android)
                const formatos = typeof Html5QrcodeSupportedFormats !== 'undefined'
                    ? [
                        Html5QrcodeSupportedFormats.CODE_128,
                        Html5QrcodeSupportedFormats.CODE_39,
                        Html5QrcodeSupportedFormats.CODE_93,
                        Html5QrcodeSupportedFormats.EAN_13,
                        Html5QrcodeSupportedFormats.ITF
                    ]
                    : undefined;

                const configInstancia = {
                    verbose: false,
                    experimentalFeatures: { useBarCodeDetectorIfSupported: true }
                };
                if (formatos) configInstancia.formatsToSupport = formatos;

                html5QrCode = new Html5Qrcode('qr-reader', configInstancia);
            }

            const cameraConfig = cameraSelecionadaId
                ? { deviceId: { exact: cameraSelecionadaId } }
                : { facingMode: 'environment' };

            scannerAtivo = true;
            await html5QrCode.start(
                cameraConfig,
                {
                    fps: 15,
                    disableFlip: true,
                    // Faixa horizontal com altura suficiente para não cortar barras finas ao tremer
                    qrbox: (viewfinderWidth, viewfinderHeight) => ({
                        width: Math.min(340, Math.floor(viewfinderWidth * 0.90)),
                        height: Math.max(95, Math.min(140, Math.floor(viewfinderHeight * 0.34)))
                    }),
                    videoConstraints: {
                        ...(cameraSelecionadaId ? { deviceId: { exact: cameraSelecionadaId } } : { facingMode: 'environment' }),
                        width: { ideal: 1920 },
                        height: { ideal: 1080 },
                        focusMode: { ideal: 'continuous' }
                    }
                },
                (texto) => processarCodigoCapturado(texto)
            );

            // Garante a linha guia exatamente no centro da faixa de leitura
            const readerEl = document.getElementById('qr-reader');
            if (readerEl) {
                readerEl.style.position = 'relative';
                let linha = document.getElementById('m-laser-guide-preciso');
                if (!linha) {
                    linha = document.createElement('div');
                    linha.id = 'm-laser-guide-preciso';
                    linha.style.cssText = 'position:absolute; left:5%; right:5%; top:50%; height:2px; background:#f26522; box-shadow:0 0 6px rgba(242,101,34,0.9); transform:translateY(-50%); pointer-events:none; z-index:20; transition: background 0.2s, box-shadow 0.2s;';
                    readerEl.appendChild(linha);
                }
            }

            await aplicarAjustesLente();
            setTimeout(() => focarAreaCamera(), 250);
        } catch (err) {
            scannerAtivo = false;
            console.warn('Câmera indisponível, use entrada manual:', err);
        }
    }

    async function pararScanner() {
        lanternaAtiva = false;
        suportaLanterna = false;
        atualizarBotaoLanterna();
        if (html5QrCode && scannerAtivo) {
            try { await html5QrCode.stop(); } catch {}
            scannerAtivo = false;
        }
    }

    function processarCodigoCapturado(valorBruto) {
        if (bloqueioLeitura) return;
        const codigo = String(valorBruto || '').trim().toUpperCase();
        if (!codigo) return;

        bloqueioLeitura = true;
        if (feedbackTatilAtivo && navigator.vibrate) navigator.vibrate(80);

        if (etapaScan === 'MAC') {
            if (loteMac.some(i => i.mac === codigo)) {
                tocarBipConfirmacao('alerta');
                mAlert('MAC Duplicado', `O MAC <strong>${codigo}</strong> já está neste lote.`).then(() => { bloqueioLeitura = false; });
                return;
            }
            macTemp = codigo;
            const avisosMac = validarPadraoEquipamentoMobile(modeloSelecionado?.nome, macTemp, '');
            if (avisosMac.length > 0) {
                tocarBipConfirmacao('alerta');
                pulsarScannerVisual('warn');
                mostrarToast(`⚠ Atenção: ${avisosMac[0]}`, 'warning', 4200);
            } else {
                tocarBipConfirmacao('mac');
                pulsarScannerVisual('ok');
                mostrarToast('MAC lido! Agora leia o Nº de Série.', 'info', 2000);
            }
            iniciarEtapaScan('SERIAL');
            setTimeout(() => { bloqueioLeitura = false; }, 900);
        } else {
            if (loteMac.some(i => i.numero_serie === codigo)) {
                tocarBipConfirmacao('alerta');
                mAlert('Série Duplicada', `O Nº de Série <strong>${codigo}</strong> já está neste lote.`).then(() => { bloqueioLeitura = false; });
                return;
            }
            loteMac.unshift({
                idLocal: Date.now(),
                produto_id: modeloSelecionado.id,
                produto_nome: modeloSelecionado.nome,
                mac: macTemp,
                numero_serie: codigo
            });
            renderizarLote();

            const avisosSerie = validarPadraoEquipamentoMobile(modeloSelecionado?.nome, '', codigo);
            if (avisosSerie.length > 0) {
                tocarBipConfirmacao('alerta');
                pulsarScannerVisual('warn');
                mostrarToast(`⚠ Adicionado (#${loteMac.length}) — ${avisosSerie[0]}`, 'warning', 4500);
            } else {
                tocarBipConfirmacao('serial');
                pulsarScannerVisual('ok');
                mostrarToast(`Nº de Série lido! (${loteMac.length} no lote)`, 'success', 2000);
            }

            const manter = document.getElementById('col-manter-modelo').checked;
            if (manter) iniciarEtapaScan('MAC');
            else mostrarPassoModelo();

            setTimeout(() => { bloqueioLeitura = false; }, 900);
        }
    }

    document.getElementById('btn-confirmar-manual')?.addEventListener('click', () => {
        const val = document.getElementById('col-input-manual').value;
        if (!val.trim()) return;
        processarCodigoCapturado(val);
    });

    document.getElementById('col-input-manual')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const val = e.target.value;
            if (val.trim()) processarCodigoCapturado(val);
        }
    });

    function renderizarLote() {
        document.getElementById('lbl-qtd-lote').innerText = loteMac.length;
        document.getElementById('btn-enviar-lote').disabled = loteMac.length === 0;
        document.getElementById('btn-limpar-lote').style.display = loteMac.length > 0 ? 'inline' : 'none';

        const container = document.getElementById('lista-lote-mac');
        if (loteMac.length === 0) {
            container.innerHTML = '<div class="m-empty-sm">Nenhum equipamento bipado ainda.</div>';
            return;
        }

        container.innerHTML = loteMac.map(item => `
            <div class="m-lote-item">
                <div>
                    <strong>${item.produto_nome}</strong>
                    <small>MAC: ${item.mac}</small>
                    <small>S/N: ${item.numero_serie}</small>
                </div>
                <button type="button" onclick="window.removerItemLote(${item.idLocal})" style="background:none; border:none; color:#ef4444; padding:6px;">
                    <i data-lucide="trash-2" style="width:16px;"></i>
                </button>
            </div>
        `).join('');
        if (window.lucide) lucide.createIcons();
    }

    window.removerItemLote = function(idLocal) {
        loteMac = loteMac.filter(i => i.idLocal !== idLocal);
        renderizarLote();
    };

    document.getElementById('btn-limpar-lote')?.addEventListener('click', async () => {
        const conf = await mConfirm('Limpar Lote', 'Deseja remover todos os itens capturados deste lote?');
        if (!conf) return;
        loteMac = [];
        renderizarLote();
    });

    document.getElementById('btn-enviar-lote')?.addEventListener('click', async () => {
        if (loteMac.length === 0) return;
        const conf = await mConfirm(
            'Enviar Conferência',
            `Deseja enviar <strong>${loteMac.length} equipamento(s)</strong>?<br><br><strong>Origem:</strong> ${confAlmoxNome}<br><strong>Destino:</strong> ${confAlmoxDestinoNome}<br><strong>Tipo:</strong> ${confTipo}`,
            'Enviar Agora'
        );
        if (!conf) return;

        const btn = document.getElementById('btn-enviar-lote');
        btn.disabled = true;
        btn.innerText = 'Enviando...';

        try {
            const dataHoje = new Date().toISOString().split('T')[0];
            const payload = loteMac.map(item => ({
                almoxarifado_id: confAlmoxId,
                almoxarifado_destino_id: confAlmoxDestinoId,
                numero_os: '',
                tipo_os: confTipo.toUpperCase(),
                data_coleta: dataHoje,
                produto_consumo_id: item.produto_id,
                mac: item.mac,
                numero_serie: item.numero_serie,
                observacoes: '',
                usuario_estoquista_id: usuario.id,
                status: 'PENDENTE'
            }));

            const { error } = await window.db.from('coletas_mac').insert(payload);
            if (error) throw error;

            await pararScanner();
            loteMac = [];
            renderizarLote();

            confAlmoxId = null;
            confAlmoxNome = '';
            confAlmoxDestinoId = null;
            confAlmoxDestinoNome = '';
            modeloSelecionado = null;
            macTemp = '';
            setPickerValue('col-almoxarifado', 'lbl-pick-col-almox', '', '', 'Toque para buscar origem...');
            setPickerValue('col-almoxarifado-destino', 'lbl-pick-col-almox-destino', '', '', 'Toque para buscar destino...');
            setPickerValue('col-produto', 'lbl-pick-col-prod', '', '', 'Toque para buscar produto...');
            const inpManual = document.getElementById('col-input-manual');
            if (inpManual) inpManual.value = '';

            await mAlert('Sucesso', 'Lote enviado com sucesso! Os equipamentos já estão disponíveis para conferência no desktop.');

            document.getElementById('coleta-step-ativa').style.display = 'none';
            document.getElementById('coleta-step-setup').style.display = 'block';
            await navegarParaView('home', false);
            window.history.pushState({ app: 'smart-cnx', view: 'home', guard: true }, '');
        } catch (err) {
            console.error(err);
            mAlert('Erro ao Enviar', err.message || 'Não foi possível gravar o lote de MACs.');
        } finally {
            btn.disabled = loteMac.length === 0;
            btn.innerHTML = `<i data-lucide="cloud-upload"></i> Enviar Lote para o Sistema`;
            if (window.lucide) lucide.createIcons();
        }
    });

    // ================= REQUISIÇÕES (SOMENTE SOLICITANTE) =================
    async function carregarRequisicoesMobile() {
        const container = document.getElementById('lista-req-mobile');
        container.innerHTML = '<div class="m-empty">Carregando...</div>';

        const idsAlmox = almoxarifadosPermitidos.map(a => a.id);
        if (idsAlmox.length === 0) {
            container.innerHTML = '<div class="m-empty">Nenhum almoxarifado vinculado.</div>';
            return;
        }

        let query = window.db
            .from('requisicoes')
            .select('*')
            .order('codigo', { ascending: false })
            .limit(80);

        if (!isAdmin && !usuario.acesso_todos_almoxarifados) {
            query = query.in('almoxarifado_requisitante_id', idsAlmox);
        }

        const statusFiltro = document.getElementById('req-filtro-status').value;
        if (statusFiltro) query = query.eq('status', statusFiltro);

        const { data, error } = await query;
        if (error) {
            console.error('Erro ao carregar requisições:', error);
            container.innerHTML = '<div class="m-empty">Erro ao carregar requisições.</div>';
            return;
        }

        requisicoesCache = data || [];
        if (requisicoesCache.length === 0) {
            container.innerHTML = '<div class="m-empty">Nenhuma requisição encontrada.</div>';
            return;
        }

        const statusAguardandoReceb = ['ENVIADA', 'ENVIADO', 'EM TRANSITO', 'AGUARDANDO RECEBIMENTO'];

        const corStatus = (s) => {
            const st = String(s || '').toUpperCase();
            if (st === 'PENDENTE') return 'background:#fef3c7; color:#b45309;';
            if (st === 'APROVADA') return 'background:#e0f2fe; color:#0369a1;';
            if (statusAguardandoReceb.includes(st)) return 'background:#ede9fe; color:#6d28d9;';
            if (st === 'CONCLUIDA' || st === 'CONCLUÍDA' || st === 'RECEBIDA') return 'background:#dcfce7; color:#166534;';
            return 'background:#fee2e2; color:#991b1b;';
        };

        container.innerHTML = requisicoesCache.map(r => {
            const st = String(r.status || '').toUpperCase();
            const cod = r.codigo ? String(r.codigo).padStart(6, '0') : String(r.id).slice(0, 6);
            const nomeDestino = r.almoxarifado_requisitante_snapshot || almoxMap[r.almoxarifado_requisitante_id] || '-';
            const nomeOrigem = r.almoxarifado_abastecedor_snapshot || almoxMap[r.almoxarifado_abastecedor_id] || '-';
            const dataRaw = r.data_solicitacao || r.data_criacao || r.criado_em || r.atualizado_em;
            const dt = dataRaw ? new Date(dataRaw).toLocaleDateString('pt-BR') : '-';
            const podeReceber = statusAguardandoReceb.includes(st);

            return `
                <div class="m-req-card">
                    <div class="m-req-top">
                        <span class="m-req-cod">#${cod}</span>
                        <span class="m-status-pill" style="${corStatus(st)}">${st}</span>
                    </div>
                    <div class="m-req-meta">
                        <div><strong>Destino:</strong> ${nomeDestino}</div>
                        <div><strong>Origem:</strong> ${nomeOrigem}</div>
                        <div><strong>Data:</strong> ${dt}</div>
                    </div>
                    <div class="m-req-actions">
                        <button type="button" onclick="window.verRequisicaoMobile('${r.id}', false)"><i data-lucide="eye" style="width:14px;"></i> Visualizar</button>
                        ${st === 'PENDENTE' ? `<button type="button" onclick="window.editarRequisicaoMobile('${r.id}')"><i data-lucide="edit-3" style="width:14px;"></i> Editar</button>` : ''}
                        ${podeReceber ? `<button type="button" class="confirm-rec" onclick="window.verRequisicaoMobile('${r.id}', true)"><i data-lucide="package-check" style="width:14px;"></i> Confirmar Receb.</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');
        if (window.lucide) lucide.createIcons();
    }

    document.getElementById('req-filtro-status')?.addEventListener('change', carregarRequisicoesMobile);
    document.getElementById('btn-refresh-req-mobile')?.addEventListener('click', carregarRequisicoesMobile);

    function abrirFormNovaRequisicao() {
        if (!temPermissaoMobile('requisicoes')) {
            mAlert('Acesso Negado', 'Você não tem permissão para criar requisições no mobile.');
            return;
        }
        if (almoxarifadosPermitidos.length === 0) {
            mAlert('Atenção', 'Nenhum almoxarifado vinculado ao seu usuário para criar requisições.');
            return;
        }

        document.getElementById('modal-req-titulo').innerText = 'Nova Requisição';
        document.getElementById('req-edit-id').value = '';
        document.getElementById('req-obs').value = '';

        setPickerValue('req-almox-sol', 'lbl-pick-req-sol', '', '', 'Toque para buscar solicitante...');
        setPickerValue('req-almox-abast', 'lbl-pick-req-abast', '', '', 'Toque para buscar abastecedor...');
        setPickerValue('req-item-prod', 'lbl-pick-req-prod', '', '', 'Toque para buscar produto...');
        document.getElementById('req-item-prod-nome').value = '';
        document.getElementById('req-item-qtd').value = '1';

        if (almoxarifadosPermitidos.length === 1) {
            const unico = almoxarifadosPermitidos[0];
            setPickerValue('req-almox-sol', 'lbl-pick-req-sol', unico.id, `${fmtCod(unico.codigo)} - ${unico.descricao}`, 'Toque para buscar solicitante...');
            if (unico.almoxarifado_abastecedor_id) {
                const abast = todosAlmoxarifados.find(a => a.id === unico.almoxarifado_abastecedor_id);
                if (abast) {
                    setPickerValue('req-almox-abast', 'lbl-pick-req-abast', abast.id, `${fmtCod(abast.codigo)} - ${abast.descricao}`, 'Toque para buscar abastecedor...');
                }
            }
        }

        reqFormItens = [];
        reqFormItensOriginais = [];
        reqFormSujo = false;
        renderizarItensFormReq();
        mudarAbaReqForm('geral');
        abrirModal('modal-req-form');
    }

    document.getElementById('btn-nova-req-mobile')?.addEventListener('click', abrirFormNovaRequisicao);

    window.editarRequisicaoMobile = async function(reqId) {
        const req = requisicoesCache.find(r => r.id === reqId);
        if (!req) return;
        const { data: itens } = await window.db.from('requisicao_itens').select('*, produtos(codigo, descricao)').eq('requisicao_id', reqId);

        document.getElementById('modal-req-titulo').innerText = 'Editar Requisição';
        document.getElementById('req-edit-id').value = req.id;

        const solId = req.almoxarifado_requisitante_id || '';
        const abastId = req.almoxarifado_abastecedor_id || '';
        setPickerValue('req-almox-sol', 'lbl-pick-req-sol', solId, almoxMap[solId] || '', 'Toque para buscar solicitante...');
        setPickerValue('req-almox-abast', 'lbl-pick-req-abast', abastId, almoxMap[abastId] || '', 'Toque para buscar abastecedor...');
        setPickerValue('req-item-prod', 'lbl-pick-req-prod', '', '', 'Toque para buscar produto...');
        document.getElementById('req-item-prod-nome').value = '';
        document.getElementById('req-item-qtd').value = '1';
        document.getElementById('req-obs').value = req.observacoes_solicitacao || '';

        reqFormItens = (itens || []).map(i => ({
            id: i.id,
            produto_id: i.produto_id,
            nome: i.produto_snapshot || (i.produtos ? `${fmtCod(i.produtos.codigo)} - ${i.produtos.descricao}` : 'Produto'),
            qtd: Number(i.qtd_solicitada) || 0
        }));
        reqFormItensOriginais = reqFormItens.map(i => ({ ...i }));

        reqFormSujo = false;
        renderizarItensFormReq();
        mudarAbaReqForm('geral');
        abrirModal('modal-req-form');
    };

    document.getElementById('btn-req-add-item')?.addEventListener('click', () => {
        const prodId = document.getElementById('req-item-prod')?.value;
        const prodNome = document.getElementById('req-item-prod-nome')?.value;
        const qtd = parseInt(document.getElementById('req-item-qtd')?.value) || 0;

        if (!prodId || qtd <= 0) {
            mAlert('Atenção', 'Selecione um produto e informe uma quantidade válida.');
            return;
        }

        const existente = reqFormItens.find(i => i.produto_id === prodId);
        if (existente) existente.qtd += qtd;
        else reqFormItens.push({ produto_id: prodId, nome: prodNome || 'Produto', qtd });

        reqFormSujo = true;
        setPickerValue('req-item-prod', 'lbl-pick-req-prod', '', '', 'Toque para buscar produto...');
        const inpNome = document.getElementById('req-item-prod-nome');
        if (inpNome) inpNome.value = '';
        const inpQtd = document.getElementById('req-item-qtd');
        if (inpQtd) inpQtd.value = '1';
        renderizarItensFormReq();
    });

    document.getElementById('btn-req-salvar')?.addEventListener('click', async () => {
        const editId = document.getElementById('req-edit-id').value;
        const solId = document.getElementById('req-almox-sol').value;
        const abastId = document.getElementById('req-almox-abast').value;
        const obs = document.getElementById('req-obs').value.trim().toUpperCase();

        if (!solId || !abastId) {
            mudarAbaReqForm('geral');
            mAlert('Atenção', 'Selecione o almoxarifado solicitante e o abastecedor.');
            return;
        }
        if (!almoxarifadoPermitido(solId)) {
            mudarAbaReqForm('geral');
            mAlert('Acesso Negado', 'O almoxarifado solicitante escolhido não está liberado para o seu usuário.');
            return;
        }
        if (reqFormItens.length === 0) {
            mudarAbaReqForm('produtos');
            mAlert('Atenção', 'Adicione pelo menos um produto à requisição.');
            return;
        }

        try {
            if (editId) {
                const { error } = await window.db.from('requisicoes').update({
                    almoxarifado_requisitante_id: solId,
                    almoxarifado_abastecedor_id: abastId,
                    observacoes_solicitacao: obs
                }).eq('id', editId);
                if (error) throw error;

                // 1. Exclui somente os itens que realmente foram removidos
                const idsMantidos = reqFormItens.filter(i => i.id).map(i => i.id);
                const removidos = reqFormItensOriginais.filter(orig => !idsMantidos.includes(orig.id));
                if (removidos.length > 0) {
                    const { error: errDel } = await window.db
                        .from('requisicao_itens')
                        .delete()
                        .in('id', removidos.map(r => r.id));
                    if (errDel) throw errDel;
                }

                // 2. Atualiza somente os itens que tiveram a quantidade alterada
                for (const item of reqFormItens) {
                    if (item.id) {
                        const orig = reqFormItensOriginais.find(o => o.id === item.id);
                        if (orig && Number(orig.qtd) !== Number(item.qtd)) {
                            const { error: errUpd } = await window.db
                                .from('requisicao_itens')
                                .update({ qtd_solicitada: item.qtd })
                                .eq('id', item.id);
                            if (errUpd) throw errUpd;
                        }
                    }
                }

                // 3. Insere somente os itens novos
                const novos = reqFormItens.filter(i => !i.id).map(i => ({
                    requisicao_id: editId,
                    produto_id: i.produto_id,
                    qtd_solicitada: i.qtd
                }));
                if (novos.length > 0) {
                    const { error: errIns } = await window.db.from('requisicao_itens').insert(novos);
                    if (errIns) throw errIns;
                }
            } else {
                const { data, error } = await window.db.from('requisicoes').insert([{
                    almoxarifado_requisitante_id: solId,
                    almoxarifado_abastecedor_id: abastId,
                    usuario_solicitante_id: usuario.id,
                    observacoes_solicitacao: obs,
                    status: 'PENDENTE'
                }]).select().single();
                if (error) throw error;

                const itensPayload = reqFormItens.map(i => ({
                    requisicao_id: data.id,
                    produto_id: i.produto_id,
                    qtd_solicitada: i.qtd
                }));
                const { error: errItens } = await window.db.from('requisicao_itens').insert(itensPayload);
                if (errItens) throw errItens;
            }

            reqFormSujo = false;
            fecharModalSilencioso('modal-req-form');
            await mAlert('Sucesso', editId ? 'Requisição atualizada!' : 'Requisição criada com sucesso!');
            if (viewAtual === 'requisicoes') carregarRequisicoesMobile();
        } catch (err) {
            console.error(err);
            mAlert('Erro', err.message || 'Falha ao salvar requisição.');
        }
    });

    function renderizarItensFormReq() {
        const lblQtd = document.getElementById('lbl-req-qtd-itens');
        if (lblQtd) lblQtd.innerText = reqFormItens.length;

        const el = document.getElementById('req-form-itens-lista');
        if (reqFormItens.length === 0) {
            el.innerHTML = '<div class="m-empty-sm">Nenhum item adicionado.</div>';
            return;
        }
        el.innerHTML = reqFormItens.map((item, idx) => `
            <div class="m-lote-item">
                <div>
                    <strong>${item.nome}</strong>
                    <small>Qtd. Solicitada: ${item.qtd}</small>
                </div>
                <button type="button" onclick="window.removerItemReqForm(${idx})" style="background:none; border:none; color:#ef4444; padding:6px;">
                    <i data-lucide="trash-2" style="width:16px;"></i>
                </button>
            </div>
        `).join('');
        if (window.lucide) lucide.createIcons();
    }

    window.removerItemReqForm = function(idx) {
        reqFormItens.splice(idx, 1);
        reqFormSujo = true;
        renderizarItensFormReq();
    };

    function formatarObsMobile(texto) {
        if (!texto) return '';
        const normalizado = String(texto)
            .replace(/\s+(?=\[(?:ITEM CORTADO|CORTE EM|REJEITADO|CANCELADO))/gi, '\n')
            .trim();
        return normalizado
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    window.verRequisicaoMobile = async function(reqId, modoReceber) {
        const req = requisicoesCache.find(r => r.id === reqId);
        if (!req) return;
        const { data: itens } = await window.db.from('requisicao_itens').select('*, produtos(codigo, descricao)').eq('requisicao_id', reqId);

        const cod = req.codigo ? String(req.codigo).padStart(6, '0') : String(req.id).slice(0, 6);
        document.getElementById('modal-det-titulo').innerText = modoReceber ? `Receber Req. #${cod}` : `Requisição #${cod}`;

        const stReq = String(req.status || '').toUpperCase();
        const jaEnviada = ['ENVIADA', 'ENVIADO', 'EM TRANSITO', 'AGUARDANDO RECEBIMENTO', 'CONCLUIDA', 'CONCLUÍDA', 'RECEBIDA', 'DIVERGENCIA', 'DIVERGÊNCIA'].includes(stReq);
        const jaAprovada = jaEnviada || stReq === 'APROVADA';

        const itensHtml = (itens || []).map(i => {
            const nome = i.produto_snapshot || (i.produtos ? `${fmtCod(i.produtos.codigo)} - ${i.produtos.descricao}` : 'Produto');
            const qtdAprov = i.qtd_aprovada;
            const qtdEnv = i.qtd_enviada;
            const isCortado = jaAprovada && qtdAprov !== null && qtdAprov !== undefined && Number(qtdAprov) === 0;
            const qtdPadraoRec = isCortado ? 0 : (qtdEnv ?? qtdAprov ?? i.qtd_solicitada);

            const partesQtd = [`Solicitado: ${i.qtd_solicitada}`];
            if (jaAprovada && qtdAprov !== null && qtdAprov !== undefined) {
                partesQtd.push(`Aprovado: ${qtdAprov}`);
            }
            if (jaEnviada && qtdEnv !== null && qtdEnv !== undefined) {
                partesQtd.push(`Enviado: ${qtdEnv}`);
            }

            const itemStyle = isCortado
                ? 'background:#fef2f2; border-color:#fecaca; color:#b91c1c;'
                : '';
            const strikeStyle = isCortado
                ? 'text-decoration:line-through; opacity:0.85; color:#b91c1c;'
                : '';
            const badgeCortado = isCortado
                ? ` <span style="display:inline-block; text-decoration:none; background:#fee2e2; color:#991b1b; border:1px solid #fca5a5; padding:1px 6px; border-radius:4px; font-size:0.62rem; font-weight:800; margin-left:4px; vertical-align:middle;">CORTADO</span>`
                : '';

            let ladoDireito = '';
            if (modoReceber) {
                ladoDireito = isCortado
                    ? `<input type="hidden" class="inp-qtd-rec" data-item-id="${i.id}" value="0"><strong style="color:#b91c1c; font-size:0.8rem; white-space:nowrap; ${strikeStyle}">Rec: 0</strong>`
                    : `<input type="number" class="m-input inp-qtd-rec" data-item-id="${i.id}" value="${qtdPadraoRec}" min="0" style="width:72px; text-align:center; padding:6px;">`;
            } else if (jaEnviada) {
                ladoDireito = `<strong style="color:${isCortado ? '#b91c1c' : 'var(--cnx-blue)'}; font-size:0.8rem; white-space:nowrap; ${strikeStyle}">Rec: ${isCortado ? '0' : (i.qtd_recebida ?? '-')}</strong>`;
            }

            return `
                <div class="m-lote-item" style="${itemStyle}">
                    <div style="flex:1; min-width:0;">
                        <strong style="display:inline; ${strikeStyle}">${nome}</strong>${badgeCortado}
                        <small style="display:block; ${strikeStyle}">${partesQtd.join(' | ')}</small>
                    </div>
                    ${ladoDireito}
                </div>
            `;
        }).join('');

        const nomeDestino = req.almoxarifado_requisitante_snapshot || almoxMap[req.almoxarifado_requisitante_id] || '-';
        const nomeOrigem = req.almoxarifado_abastecedor_snapshot || almoxMap[req.almoxarifado_abastecedor_id] || '-';

        document.getElementById('modal-det-body').innerHTML = `
            <div style="font-size:0.8rem; color:#475569; margin-bottom:12px; line-height:1.5;">
                <div><strong>Status:</strong> ${stReq}</div>
                <div><strong>Destino:</strong> ${nomeDestino}</div>
                <div><strong>Origem:</strong> ${nomeOrigem}</div>
                ${req.observacoes_solicitacao ? `
                    <div style="margin-top:6px;">
                        <strong>Obs:</strong>
                        <div class="m-obs-box">${formatarObsMobile(req.observacoes_solicitacao)}</div>
                    </div>
                ` : ''}
            </div>
            <div class="m-lote-list">${itensHtml}</div>
        `;

        document.getElementById('modal-det-footer').innerHTML = modoReceber
            ? `<button type="button" class="m-btn-outline" id="btn-cancelar-rec">Cancelar</button>
               <button type="button" class="m-btn-success" id="btn-confirmar-recebimento-mobile">Confirmar</button>`
            : `<button type="button" class="m-btn-primary" id="btn-fechar-det">Fechar</button>`;

        if (modoReceber) {
            document.getElementById('btn-cancelar-rec').onclick = () => fecharModalSilencioso('modal-req-detalhes');
            document.getElementById('btn-confirmar-recebimento-mobile').onclick = async () => {
                const conf = await mConfirm('Confirmar Recebimento', 'Deseja confirmar o recebimento com as quantidades informadas?');
                if (!conf) return;
                try {
                    const inputs = document.querySelectorAll('.inp-qtd-rec');
                    for (const inp of inputs) {
                        await window.db.from('requisicao_itens')
                            .update({ qtd_recebida: parseInt(inp.value) || 0 })
                            .eq('id', inp.dataset.itemId);
                    }
                    await window.db.from('requisicoes').update({ status: 'CONCLUIDA' }).eq('id', reqId);
                    fecharModalSilencioso('modal-req-detalhes');
                    await mAlert('Concluído', 'Recebimento confirmado com sucesso!');
                    carregarRequisicoesMobile();
                } catch (err) {
                    mAlert('Erro', err.message || 'Falha ao confirmar recebimento.');
                }
            };
        } else {
            document.getElementById('btn-fechar-det').onclick = () => fecharModalSilencioso('modal-req-detalhes');
        }

        abrirModal('modal-req-detalhes');
    };

    // ================= MINHA CONTA =================
    document.querySelectorAll('.m-toggle-pass').forEach(btn => {
        btn.addEventListener('click', () => {
            const input = document.getElementById(btn.dataset.target);
            if (!input) return;
            const estavaMascarado = input.classList.toggle('m-pass-masked');
            const visivel = !estavaMascarado;
            btn.innerHTML = `<i data-lucide="${visivel ? 'eye' : 'eye-off'}"></i>`;
            btn.style.color = visivel ? 'var(--cnx-orange)' : '#94a3b8';
            if (window.lucide) lucide.createIcons();
        });
    });

    const inAvatar = document.getElementById('m-input-avatar');
    document.getElementById('btn-m-upload-avatar')?.addEventListener('click', () => inAvatar.click());
    inAvatar?.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;

        try {
            const filename = `avatar_${usuario.id}_${Date.now()}.${file.name.split('.').pop()}`;
            const { error: upErr } = await window.db.storage.from('avatar_usuario').upload(filename, file);
            if (upErr) throw upErr;

            const publicUrl = window.db.storage.from('avatar_usuario').getPublicUrl(filename).data.publicUrl;
            const { error: dbErr } = await window.db.from('usuarios').update({ avatar_url: publicUrl }).eq('id', usuario.id);
            if (dbErr) throw dbErr;

            usuario.avatar_url = publicUrl;
            preencherPerfil();
            mAlert('Sucesso', 'Foto de perfil atualizada!');
        } catch (err) {
            mAlert('Erro', 'Não foi possível atualizar a foto.');
        }
    });

    document.getElementById('btn-m-salvar-senha')?.addEventListener('click', async () => {
        const s1 = document.getElementById('m-nova-senha').value;
        const s2 = document.getElementById('m-confirma-senha').value;

        if (!s1 || s1.length < 6) { mAlert('Atenção', 'A senha deve ter pelo menos 6 caracteres.'); return; }
        if (s1 !== s2) { mAlert('Atenção', 'As senhas não coincidem.'); return; }

        const conf = await mConfirm('Alterar Senha', 'Deseja confirmar a alteração da sua senha?');
        if (!conf) return;

        const { error } = await window.db.auth.updateUser({ password: s1 });
        if (error) { mAlert('Erro', error.message); return; }

        document.getElementById('m-nova-senha').value = '';
        document.getElementById('m-confirma-senha').value = '';
        mAlert('Sucesso', 'Senha atualizada com sucesso!');
    });

    document.getElementById('btn-m-logout')?.addEventListener('click', async () => {
        const conf = await mConfirm('Sair', 'Deseja encerrar sua sessão?', 'Sair');
        if (!conf) return;
        await executarLogoutMobile();
    });

    // ================= ANIMAÇÃO DE LOGOUT (MOBILE) =================
    function exibirAnimacaoLogoutMobile(subtitulo = 'Encerrando sua sessão com segurança...') {
        if (!document.getElementById('style-cnx-logout-anim')) {
            const style = document.createElement('style');
            style.id = 'style-cnx-logout-anim';
            style.textContent = `
                #cnx-logout-overlay {
                    position: fixed;
                    inset: 0;
                    z-index: 99999;
                    background: radial-gradient(circle at center, rgba(0, 43, 91, 0.94) 0%, rgba(2, 16, 36, 0.98) 100%);
                    backdrop-filter: blur(8px);
                    -webkit-backdrop-filter: blur(8px);
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 1.5rem;
                    text-align: center;
                    box-sizing: border-box;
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
                    animation: cnxLogoutSpinCW 0.95s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
                }
                .cnx-logout-ring-int {
                    position: absolute;
                    inset: 8px;
                    border-radius: 50%;
                    border: 2.5px solid rgba(255, 255, 255, 0.06);
                    border-bottom-color: #38bdf8;
                    border-left-color: #38bdf8;
                    animation: cnxLogoutSpinCCW 0.8s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite;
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
                @keyframes cnxLogoutSpinCW {
                    to { transform: rotate(360deg); }
                }
                @keyframes cnxLogoutSpinCCW {
                    to { transform: rotate(-360deg); }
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

        const nomeCompleto = (usuario?.nome_completo || document.getElementById('m-footer-nome')?.innerText || '').trim();
        const primeiroNome = nomeCompleto && nomeCompleto !== '-' && nomeCompleto !== 'Carregando...'
            ? nomeCompleto.split(' ')[0]
            : '';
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
    }

    async function executarLogoutMobile(subtitulo = 'Encerrando sua sessão com segurança...') {
        exibirAnimacaoLogoutMobile(subtitulo);
        try {
            await Promise.all([
                pararScanner(),
                window.db.auth.signOut(),
                new Promise(resolve => setTimeout(resolve, 950))
            ]);
        } finally {
            window.location.replace('../index.html');
        }
    }

    await inicializar();
})();