const initialData = [
    {
        id: 1,
        title: "Mantenimiento de Plataforma",
        desc: "La plataforma moodle estará inactiva este sábado por mantenimiento programado. Se recomienda descargar material con anticipación.",
        category: "importantes",
        major: "Sistemas Computacionales",
        date: new Date().toISOString(),
        timestamp: Date.now()
    },
    {
        id: 2,
        title: "Feria Gastronómica 2025",
        desc: "Invitamos a toda la comunidad a degustar platillos regionales preparados por nuestros estudiantes. ¡No te lo pierdas!",
        category: "eventos",
        major: "Gastronomía",
        date: new Date().toISOString(),
        timestamp: Date.now() - 10000000
    },
    {
        id: 3,
        title: "Se solicita practicante",
        desc: "Empresa de desarrollo busca talento joven para proyecto innovador. Enviar CV a vinculación universitaria.",
        category: "vacantes",
        major: "Todas",
        date: new Date().toISOString(),
        timestamp: Date.now() - 5000000
    }
];

let posts = JSON.parse(localStorage.getItem('posts_v2')) || initialData;
let currentUser = localStorage.getItem('currentUser') || 'guest';
let currentFilter = localStorage.getItem('currentFilter') || 'all';
let searchQuery = '';

const dateOptions = { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric', 
    hour: '2-digit', 
    minute: '2-digit'
};

function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('es-MX', dateOptions);
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <i class="fa-solid fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
        <span>${message}</span>
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function toggleTheme() {
    const body = document.body;
    const icon = document.querySelector('.theme-toggle i');
    const currentTheme = body.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    body.setAttribute('data-theme', newTheme);
    icon.className = newTheme === 'light' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    localStorage.setItem('theme', newTheme);
}

function renderHeader() {
    const container = document.getElementById('auth-controls');
    if (currentUser === 'admin') {
        container.innerHTML = `
            <div class="btn btn-admin-badge"><i class="fa-solid fa-user-shield"></i> Administrador</div>
            <button class="btn btn-publish" onclick="openModal('modal-create')">
                <i class="fa-solid fa-plus"></i> Publicar
            </button>
            <button class="btn btn-logout" onclick="logout()">
                <i class="fa-solid fa-right-from-bracket"></i> Salir
            </button>
        `;
    } else if (currentUser === 'alumno') {
        container.innerHTML = `
            <div class="btn-admin-badge">
                <i class="fa-solid fa-user-graduate"></i> Alumno
            </div>
            <button class="btn btn-logout" onclick="logout()">Salir</button>
        `;
    } else {
        container.innerHTML = `
            <button class="btn btn-login" onclick="openModal('modal-login')">
                <i class="fa-solid fa-right-to-bracket"></i> Acceso
            </button>
        `;
    }
}

function renderStats() {
    const statsSection = document.getElementById('stats-section');
    
    if (currentUser !== 'admin') {
        statsSection.classList.add('hidden');
        return;
    }

    statsSection.classList.remove('hidden');
    
    const total = posts.length;
    const importantes = posts.filter(p => p.category === 'importantes').length;
    const eventos = posts.filter(p => p.category === 'eventos').length;
    const vacantes = posts.filter(p => p.category === 'vacantes').length;

    statsSection.innerHTML = `
        <div class="stat-card">
            <div class="stat-icon" style="background: linear-gradient(135deg, #ddd6fe 0%, #c4b5fd 100%); color: #7c3aed;">
                <i class="fa-solid fa-bullhorn"></i>
            </div>
            <div class="stat-info">
                <h3>${total}</h3>
                <p>Total Anuncios</p>
            </div>
        </div>
        <div class="stat-card">
            <div class="stat-icon" style="background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%); color: #f97316;">
                <i class="fa-solid fa-star"></i>
            </div>
            <div class="stat-info">
                <h3>${importantes}</h3>
                <p>Importantes</p>
            </div>
        </div>
        <div class="stat-card">
            <div class="stat-icon" style="background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%); color: #22c55e;">
                <i class="fa-solid fa-calendar-days"></i>
            </div>
            <div class="stat-info">
                <h3>${eventos}</h3>
                <p>Eventos</p>
            </div>
        </div>
        <div class="stat-card">
            <div class="stat-icon" style="background: linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%); color: #8b5cf6;">
                <i class="fa-solid fa-briefcase"></i>
            </div>
            <div class="stat-info">
                <h3>${vacantes}</h3>
                <p>Vacantes</p>
            </div>
        </div>
    `;
}

function getCategoryIcon(category) {
    const icons = {
        'importantes': 'fa-star',
        'eventos': 'fa-calendar-days',
        'generales': 'fa-circle-info',
        'vacantes': 'fa-briefcase'
    };
    return icons[category] || 'fa-circle-info';
}

function handleSearch() {
    searchQuery = document.getElementById('searchInput').value.toLowerCase();
    renderFeed();
}

function renderFeed() {
    const grid = document.getElementById('feed-grid');
    const majorFilter = document.getElementById('majorFilter').value;
    grid.innerHTML = '';

    const now = new Date();

    let filteredPosts = posts.filter(post => {
        const postDate = new Date(post.date);
        
        if (currentFilter !== 'all' && post.category !== currentFilter) return false;
        
        if (majorFilter !== 'all' && post.major !== majorFilter && post.major !== 'Todas') return false;

        if (currentUser !== 'admin' && postDate > now) return false;

        if (searchQuery) {
            const matchesSearch = 
                post.title.toLowerCase().includes(searchQuery) ||
                post.desc.toLowerCase().includes(searchQuery) ||
                post.major.toLowerCase().includes(searchQuery);
            if (!matchesSearch) return false;
        }

        return true;
    });

    filteredPosts.sort((a, b) => new Date(b.date) - new Date(a.date));

    if (filteredPosts.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <i class="fa-regular fa-folder-open empty-icon"></i>
                <h3>No hay anuncios para mostrar</h3>
                <p style="margin-top: 8px;">Intenta cambiar los filtros o la búsqueda</p>
            </div>
        `;
        return;
    }

    filteredPosts.forEach(post => {
        const isScheduled = new Date(post.date) > now;
        
        let badgeClass = '';
        let badgeText = '';
        let iconClass = '';
        
        switch(post.category) {
            case 'importantes': 
                badgeClass = 'badge-importante'; 
                badgeText = 'Importante'; 
                iconClass = 'icon-importantes';
                break;
            case 'eventos': 
                badgeClass = 'badge-evento'; 
                badgeText = 'Evento'; 
                iconClass = 'icon-eventos';
                break;
            case 'vacantes': 
                badgeClass = 'badge-vacantes'; 
                badgeText = 'Vacante'; 
                iconClass = 'icon-vacantes';
                break;
            default: 
                badgeClass = 'badge-general'; 
                badgeText = 'General';
                iconClass = 'icon-generales';
        }

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            ${isScheduled ? `
                <div class="scheduled-overlay ${currentUser === 'admin' ? 'overlay-admin' : ''}">
                   ${currentUser === 'admin' ? '<span class="scheduled-badge"><i class="fa-solid fa-clock"></i> Programado</span>' : ''}
                </div>` 
            : ''}
            
            <div class="card-icon ${iconClass}">
                <i class="fa-solid ${getCategoryIcon(post.category)}"></i>
            </div>
            
            <div class="card-header">
                <h3 class="card-title">${post.title}</h3>
                <span class="badge ${badgeClass}">${badgeText}</span>
            </div>
            
            <div class="card-meta">
                <i class="fa-regular fa-clock"></i>
                <span>${formatDate(post.date)}</span>
            </div>

            <div class="card-content">
                ${post.desc}
            </div>

            <div class="card-footer">
                <div class="target-major">
                    <i class="fa-solid fa-graduation-cap"></i> ${post.major}
                </div>
                ${currentUser === 'admin' ? `
                    <button class="btn-delete" onclick="deletePost(${post.id})">
                        <i class="fa-solid fa-trash"></i> Borrar
                    </button>
                ` : ''}
            </div>
        `;
        grid.appendChild(card);
    });
}

function filterCategory(cat, btnElement) {
    currentFilter = cat;
    localStorage.setItem('currentFilter', cat);
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btnElement.classList.add('active');
    renderFeed();
}

function handlePublish(e) {
    e.preventDefault();
    
    const title = document.getElementById('post-title').value;
    const desc = document.getElementById('post-desc').value;
    const cat = document.getElementById('post-cat').value;
    const major = document.getElementById('post-major').value;
    const scheduledDate = document.getElementById('post-date').value;

    const finalDate = scheduledDate ? new Date(scheduledDate).toISOString() : new Date().toISOString();

    const newPost = {
        id: Date.now(),
        title,
        desc,
        category: cat,
        major,
        date: finalDate,
        timestamp: Date.now()
    };

    posts.unshift(newPost);
    localStorage.setItem('posts_v2', JSON.stringify(posts));
    
    closeModal('modal-create');
    e.target.reset();
    renderFeed();
    renderStats();
    
    const message = scheduledDate ? 'Anuncio programado correctamente' : 'Anuncio publicado exitosamente';
    showToast(message, 'success');
}

function deletePost(id) {
    if(confirm('¿Seguro que quieres eliminar este anuncio?')) {
        posts = posts.filter(p => p.id !== id);
        localStorage.setItem('posts_v2', JSON.stringify(posts));
        renderFeed();
        renderStats();
        showToast('Anuncio eliminado correctamente', 'success');
    }
}

function openModal(id) {
    document.getElementById(id).style.display = 'flex';
}

function closeModal(id) {
    document.getElementById(id).style.display = 'none';
}

function login(role) {
    currentUser = role;
    localStorage.setItem('currentUser', role);
    closeModal('modal-login');
    renderHeader();
    renderStats();
    renderFeed();
    showToast(`Sesión iniciada como ${role === 'admin' ? 'Administrador' : 'Alumno'}`, 'success');
}

function logout() {
    currentUser = 'guest';
    localStorage.setItem('currentUser', 'guest');
    renderHeader();
    renderStats();
    renderFeed();
    showToast('Sesión cerrada correctamente', 'success');
}

window.onclick = function(event) {
    if (event.target.classList.contains('modal-overlay')) {
        event.target.style.display = 'none';
    }
}

// Inicializar tema guardado
const savedTheme = localStorage.getItem('theme') || 'light';
document.body.setAttribute('data-theme', savedTheme);
const themeIcon = document.querySelector('.theme-toggle i');
if (themeIcon) {
    themeIcon.className = savedTheme === 'light' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
}

// Restaurar filtro guardado
const savedFilter = localStorage.getItem('currentFilter') || 'all';
currentFilter = savedFilter;
setTimeout(() => {
    const buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(btn => {
        btn.classList.remove('active');
        const btnText = btn.textContent.toLowerCase();
        if ((savedFilter === 'all' && btnText.includes('todos')) ||
            btnText.includes(savedFilter)) {
            btn.classList.add('active');
        }
    });
}, 100);

// Inicializar
renderHeader();
renderStats();
renderFeed();