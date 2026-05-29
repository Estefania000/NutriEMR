// --- STORAGE (Web Storage) ---
const STORAGE_KEYS = {
    PACIENTES: 'nutrimre_pacientes',
    CONSULTAS: 'nutrimre_consultas'
};

const storage = {
    getPacientes: () => JSON.parse(localStorage.getItem(STORAGE_KEYS.PACIENTES) || '[]'),
    setPacientes: (pacientes) => localStorage.setItem(STORAGE_KEYS.PACIENTES, JSON.stringify(pacientes)),
    getConsultas: () => JSON.parse(localStorage.getItem(STORAGE_KEYS.CONSULTAS) || '[]'),
    setConsultas: (consultas) => localStorage.setItem(STORAGE_KEYS.CONSULTAS, JSON.stringify(consultas)),
    clearAllData: () => {
        localStorage.removeItem(STORAGE_KEYS.PACIENTES);
        localStorage.removeItem(STORAGE_KEYS.CONSULTAS);
    }
};

// --- IMC Y DIAGNÓSTICO ---
function calcularIMC(peso, altura) {
    if (!peso || !altura || altura <= 0) return null;
    const imc = peso / (altura * altura);
    return Math.round(imc * 10) / 10;
}

function obtenerDiagnostico(imc) {
    if (imc === null) return 'Sin datos';
    if (imc < 18.5) return 'Bajo peso';
    if (imc < 25) return 'Peso normal';
    if (imc < 30) return 'Sobrepeso';
    return 'Obesidad';
}

// --- PACIENTES ---
function registrarPaciente(nombre, edad, peso, altura) {
    if (!nombre || !edad || !peso || !altura) {
        return { success: false, msg: 'Todos los campos son obligatorios' };
    }
    const pacientes = storage.getPacientes();
    const nuevoId = Date.now();
    const imc = calcularIMC(parseFloat(peso), parseFloat(altura));
    const diagnostico = obtenerDiagnostico(imc);
    const paciente = {
        id: nuevoId,
        nombre: nombre.trim(),
        edad: parseInt(edad),
        pesoKg: parseFloat(peso),
        alturaMts: parseFloat(altura),
        imc: imc,
        diagnostico: diagnostico,
        fechaRegistro: new Date().toISOString()
    };
    pacientes.push(paciente);
    storage.setPacientes(pacientes);
    return { success: true, paciente };
}

function getPacienteById(id) {
    return storage.getPacientes().find(p => p.id === id) || null;
}

function getAllPacientes() {
    return storage.getPacientes();
}

// --- CONSULTAS ---
function crearConsulta(pacienteId, fecha, hora, evolucion, plan, consultaIdEditar = null) {
    if (!pacienteId || !fecha || !hora) return { success: false, msg: 'Complete fecha y hora' };
    const paciente = getPacienteById(parseInt(pacienteId));
    if (!paciente) return { success: false, msg: 'Paciente no existe' };

    let consultas = storage.getConsultas();
    if (consultaIdEditar) {
        const index = consultas.findIndex(c => c.id === parseInt(consultaIdEditar));
        if (index === -1) return { success: false, msg: 'Consulta no encontrada' };
        consultas[index] = { ...consultas[index], fecha, hora, evolucion: evolucion || '', planAlimentacion: plan || '', fechaModificacion: new Date().toISOString() };
        storage.setConsultas(consultas);
        return { success: true, msg: 'Consulta actualizada' };
    }

    const nueva = {
        id: Date.now(),
        pacienteId: paciente.id,
        pacienteNombre: paciente.nombre,
        fecha, hora,
        evolucion: evolucion || '',
        planAlimentacion: plan || '',
        fechaCreacion: new Date().toISOString()
    };
    consultas.push(nueva);
    storage.setConsultas(consultas);
    return { success: true, consulta: nueva };
}

function getConsultasOrdenadas() {
    const consultas = storage.getConsultas();
    return [...consultas].sort((a, b) => new Date(`${b.fecha}T${b.hora}`) - new Date(`${a.fecha}T${a.hora}`));
}

function eliminarConsulta(id) {
    const nuevas = storage.getConsultas().filter(c => c.id !== parseInt(id));
    storage.setConsultas(nuevas);
}

function getConsultaById(id) {
    return storage.getConsultas().find(c => c.id === parseInt(id));
}

// --- AUTENTICACIÓN ---
function login(nombre) {
    if (!nombre || !nombre.trim()) return false;
    sessionStorage.setItem('nutrimre_logged', 'true');
    sessionStorage.setItem('nutrimre_nombre', nombre.trim());
    return true;
}
function logout() { sessionStorage.removeItem('nutrimre_logged'); sessionStorage.removeItem('nutrimre_nombre'); }
function isAuthenticated() { return sessionStorage.getItem('nutrimre_logged') === 'true'; }
function getCurrentUser() { return sessionStorage.getItem('nutrimre_nombre') || 'Nutriólogo'; }

// --- RENDERIZADO UI ---
let editMode = false;
let editingConsultaId = null;

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
}

function renderPacientesLista() {
    const container = document.getElementById('listaPacientes');
    const counter = document.getElementById('pacientesCount');
    if (!container) return;
    const pacientes = getAllPacientes();
    if (counter) counter.innerText = pacientes.length;
    
    if (!pacientes.length) { 
        container.innerHTML = '<div class="empty-message">No hay pacientes registrados</div>'; 
        return; 
    }
    container.innerHTML = pacientes.map(p => `
        <div class="patient-card">
            <div class="patient-info">
                <h4>${escapeHtml(p.nombre)}</h4>
                <div>
                    <span class="imc-tag">IMC ${p.imc}</span>
                    <span class="imc-tag">${p.diagnostico}</span>
                </div>
                <div class="patient-meta">${p.edad} años · ${p.pesoKg} kg · ${p.alturaMts} m</div>
            </div>
            <button class="btn-select" data-id="${p.id}">Seleccionar</button>
        </div>
    `).join('');
    
    document.querySelectorAll('.btn-select').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById('selectPacienteConsulta').value = btn.getAttribute('data-id');
            document.getElementById('consultaMsg').innerHTML = 'Paciente seleccionado correctamente';
        });
    });
}

function renderSelectPacientes() {
    const select = document.getElementById('selectPacienteConsulta');
    if (!select) return;
    const pacientes = getAllPacientes();
    select.innerHTML = '<option value="">-- Seleccionar paciente --</option>' + pacientes.map(p => `<option value="${p.id}">${escapeHtml(p.nombre)} (IMC ${p.imc})</option>`).join('');
}

function renderHistorial() {
    const container = document.getElementById('historialConsultas');
    if (!container) return;
    const consultas = getConsultasOrdenadas();
    if (!consultas.length) { 
        container.innerHTML = '<div class="empty-message">No hay consultas registradas</div>'; 
        return; 
    }
    container.innerHTML = consultas.map(c => {
        const paciente = getPacienteById(c.pacienteId);
        const nombrePac = paciente ? paciente.nombre : c.pacienteNombre;
        return `
            <div class="history-item">
                <div class="history-header">
                    <span class="history-patient">${escapeHtml(nombrePac)}</span>
                    <span class="history-date">${c.fecha} · ${c.hora}</span>
                    <div class="history-actions">
                        <button class="btn-edit" data-id="${c.id}">Editar</button>
                        <button class="btn-delete" data-id="${c.id}">Eliminar</button>
                    </div>
                </div>
                <div class="history-evolution"><strong>Evolución:</strong> ${escapeHtml(c.evolucion)}</div>
                <div class="history-plan"><strong>Plan alimentación:</strong> ${escapeHtml(c.planAlimentacion)}</div>
            </div>
        `;
    }).join('');
    
    document.querySelectorAll('.btn-edit').forEach(btn => btn.addEventListener('click', () => editarConsulta(parseInt(btn.dataset.id))));
    document.querySelectorAll('.btn-delete').forEach(btn => btn.addEventListener('click', () => { 
        if (confirm('¿Eliminar esta consulta?')) { 
            eliminarConsulta(btn.dataset.id); 
            renderHistorial(); 
            if (editMode && editingConsultaId === parseInt(btn.dataset.id)) cancelarEdicion(); 
        } 
    }));
}

function editarConsulta(id) {
    const c = getConsultaById(id);
    if (!c) return;
    document.getElementById('selectPacienteConsulta').value = c.pacienteId;
    document.getElementById('fechaConsulta').value = c.fecha;
    document.getElementById('horaConsulta').value = c.hora;
    document.getElementById('evolucion').value = c.evolucion;
    document.getElementById('planAlimentacion').value = c.planAlimentacion;
    editMode = true;
    editingConsultaId = id;
    document.getElementById('crearConsultaBtn').textContent = 'Guardar cambios';
    document.getElementById('cancelarEdicionConsulta').style.display = 'inline-block';
    document.getElementById('consultaMsg').innerHTML = `Editando consulta del ${c.fecha}`;
}

function cancelarEdicion() {
    editMode = false;
    editingConsultaId = null;
    document.getElementById('crearConsultaBtn').textContent = 'Guardar consulta';
    document.getElementById('cancelarEdicionConsulta').style.display = 'none';
    document.getElementById('evolucion').value = '';
    document.getElementById('planAlimentacion').value = '';
    document.getElementById('fechaConsulta').value = '';
    document.getElementById('horaConsulta').value = '';
    document.getElementById('consultaMsg').innerHTML = '';
}

function guardarConsultaHandler() {
    const pacienteId = document.getElementById('selectPacienteConsulta').value;
    const fecha = document.getElementById('fechaConsulta').value;
    const hora = document.getElementById('horaConsulta').value;
    const evolucion = document.getElementById('evolucion').value;
    const plan = document.getElementById('planAlimentacion').value;
    
    if (editMode && editingConsultaId) {
        const res = crearConsulta(pacienteId, fecha, hora, evolucion, plan, editingConsultaId);
        if (res.success) { 
            cancelarEdicion(); 
            renderHistorial(); 
            document.getElementById('consultaMsg').innerHTML = 'Consulta actualizada correctamente'; 
        } else { 
            document.getElementById('consultaMsg').innerHTML = res.msg; 
        }
    } else {
        const res = crearConsulta(pacienteId, fecha, hora, evolucion, plan);
        if (res.success) { 
            document.getElementById('evolucion').value = ''; 
            document.getElementById('planAlimentacion').value = ''; 
            document.getElementById('fechaConsulta').value = ''; 
            document.getElementById('horaConsulta').value = ''; 
            renderHistorial(); 
            document.getElementById('consultaMsg').innerHTML = 'Consulta guardada correctamente'; 
        } else { 
            document.getElementById('consultaMsg').innerHTML = res.msg; 
        }
    }
}

function guardarPacienteHandler() {
    const nombre = document.getElementById('pacNombre').value;
    const edad = document.getElementById('pacEdad').value;
    const peso = document.getElementById('pacPeso').value;
    const altura = document.getElementById('pacAltura').value;
    const res = registrarPaciente(nombre, edad, peso, altura);
    if (res.success) {
        document.getElementById('pacNombre').value = '';
        document.getElementById('pacEdad').value = '';
        document.getElementById('pacPeso').value = '';
        document.getElementById('pacAltura').value = '';
        document.getElementById('pacienteMsg').innerHTML = 'Paciente registrado correctamente';
        renderPacientesLista(); 
        renderSelectPacientes();
        setTimeout(() => document.getElementById('pacienteMsg').innerHTML = '', 2500);
    } else {
        document.getElementById('pacienteMsg').innerHTML = res.msg;
    }
}

function clearAllData() {
    if (confirm('¿Eliminar todos los pacientes y consultas? Esta acción no se puede deshacer.')) {
        storage.clearAllData();
        renderPacientesLista(); 
        renderSelectPacientes(); 
        renderHistorial(); 
        cancelarEdicion();
    }
}

function showDashboard() {
    document.getElementById('loginView').style.display = 'none';
    document.getElementById('dashboardView').style.display = 'block';
    document.getElementById('displayNutri').innerText = getCurrentUser();
    renderPacientesLista(); 
    renderSelectPacientes(); 
    renderHistorial();
}

function showLogin() {
    document.getElementById('loginView').style.display = 'flex';
    document.getElementById('dashboardView').style.display = 'none';
}

// --- EVENTOS ---
document.addEventListener('DOMContentLoaded', () => {
    if (isAuthenticated()) showDashboard(); else showLogin();

    document.getElementById('ingresarBtn')?.addEventListener('click', () => {
        const nombre = document.getElementById('nutriNombre').value;
        if (login(nombre)) showDashboard();
        else { const err = document.getElementById('loginError'); err.style.display = 'block'; setTimeout(() => err.style.display = 'none', 2500); }
    });
    
    document.getElementById('logoutBtn')?.addEventListener('click', () => { logout(); showLogin(); cancelarEdicion(); });
    document.getElementById('clearAllDataBtn')?.addEventListener('click', clearAllData);
    document.getElementById('guardarPacienteBtn')?.addEventListener('click', guardarPacienteHandler);
    document.getElementById('crearConsultaBtn')?.addEventListener('click', guardarConsultaHandler);
    document.getElementById('cancelarEdicionConsulta')?.addEventListener('click', cancelarEdicion);
});