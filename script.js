// --- DATOS INICIALES ---
const initialData = [
    {
        id: 1,
        title: "Semana de la Ciencia",
        desc: "Exposición de proyectos finales de ingeniería. ¡Ven y apoya a tus compañeros!",
        category: "eventos",
        majors: ["Todas"],
        date: new Date().toISOString(),
        images: [], // Usamos array ahora
        image: null, // Legacy support
        likes: [], comments: []
    }
];

// --- VARIABLES ---
let posts = JSON.parse(localStorage.getItem('posts_final')) || initialData;
let currentUser = localStorage.getItem('currentUser') || 'guest';
let currentFilter = 'all';
let searchQuery = '';

// --- API CLIMA ---
async function getWeather() {
    const widget = document.getElementById('weather-widget');
    try {
        const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=20.66&longitude=-103.35&current_weather=true');
        const data = await res.json();
        const temp = Math.round(data.current_weather.temperature);
        widget.innerHTML = `<i class="fa-solid fa-cloud-sun" style="color: var(--accent)"></i> ${temp}°C Zapopan`;
    } catch (e) { widget.innerHTML = '<span>--°C</span>'; }
}

// --- RENDERIZADO ---
function renderFeed() {
    const grid = document.getElementById('feed-grid');
    const majorF = document.getElementById('majorFilter').value;
    grid.innerHTML = '';
    const now = new Date();

    let filtered = posts.filter(p => {
        if(currentFilter !== 'all' && p.category !== currentFilter) return false;
        if(majorF !== 'all') {
            const pm = p.majors || ["Todas"];
            if(!pm.includes(majorF) && !pm.includes("Todas")) return false;
        }
        if(currentUser !== 'admin' && new Date(p.date) > now) return false;
        if(searchQuery && !p.title.toLowerCase().includes(searchQuery) && !p.desc.toLowerCase().includes(searchQuery)) return false;
        return true;
    });

    if(filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:50px;opacity:0.6"><h3>No hay publicaciones</h3></div>`;
        return;
    }

    filtered.forEach(p => {
        const isScheduled = new Date(p.date) > now;
        const liked = p.likes.includes(currentUser);
        // Etiquetas
        const tagsHTML = (p.majors || []).slice(0,2).map(m => 
            `<span class="tag">${m.replace('Ingeniería en ','Ing. ').replace('Licenciatura en ','Lic. ')}</span>`
        ).join('');
        
        // --- MANEJO DE IMÁGENES (Galería vs Singular) ---
        let postImages = p.images || [];
        if (!p.images && p.image) postImages = [p.image]; // Compatibilidad con posts viejos

        let imgHTML = '';
        if (postImages.length > 0) {
            const imagesTags = postImages.map(src => 
                `<img src="${src}" class="gallery-img ${postImages.length === 1 ? 'single' : ''}" onclick="openImageViewer(this.src)" loading="lazy">`
            ).join('');
            const hint = postImages.length > 1 ? `<div class="gallery-hint"><i class="fa-solid fa-layer-group"></i> ${postImages.length}</div>` : '';
            imgHTML = `<div class="gallery-scroll">${imagesTags}${hint}</div>`;
        } else {
            // Fallback Patrón
            imgHTML = `<div class="card-img-box"><div class="pattern-box pat-${p.category}"><i class="fa-solid fa-image"></i></div></div>`;
        }

        // Comentarios
        const commsHTML = p.comments.map(c => `
            <div class="comment-item">
                ${createAvatarHTML(c.user)}
                <div class="comment-content">
                    <span class="comment-user">${c.user}</span>
                    <span class="comment-text">${c.text}</span>
                </div>
            </div>
        `).join('');

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            ${isScheduled ? '<div class="scheduled">PROGRAMADO</div>' : ''}
            
            <div style="position:relative">
                ${imgHTML}
                <span class="card-badge" style="background:${getBadgeColor(p.category)}">${p.category}</span>
            </div>

            <div class="card-body">
                <div class="card-meta">
                    <span>${new Date(p.date).toLocaleDateString()}</span>
                </div>
                <h3 class="card-title">${p.title}</h3>
                <div class="tags-row">${tagsHTML}</div>
                <p class="card-desc">${p.desc}</p>
                <div class="card-footer">
                    <button class="action-btn ${liked?'liked':''}" onclick="toggleLike(${p.id})">
                        <i class="fa-${liked?'solid':'regular'} fa-heart"></i> ${p.likes.length}
                    </button>
                    <button class="action-btn" onclick="toggleComments(${p.id})">
                        <i class="fa-regular fa-comment"></i> ${p.comments.length}
                    </button>
                    ${currentUser==='admin' ? `<button class="action-btn" onclick="deletePost(${p.id})"><i class="fa-solid fa-trash"></i></button>` : ''}
                </div>
            </div>
            <div id="comms-${p.id}" class="comments-box">
                <div style="max-height:150px;overflow-y:auto;margin-bottom:10px">${commsHTML}</div>
                <div class="comment-input-area">
                    <input type="text" id="in-${p.id}" class="comment-input-field" placeholder="Comentar...">
                    <button class="btn" style="width:auto;padding:5px 15px" onclick="addComment(${p.id})"><i class="fa-solid fa-paper-plane"></i></button>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
    
    setTimeout(checkScroll, 100);
}

// --- CREAR POST (MULTIPLE IMAGES) ---
async function handlePublish(e) {
    e.preventDefault();
    const title = document.getElementById('post-title').value;
    const desc = document.getElementById('post-desc').value;
    const cat = document.getElementById('post-cat').value;
    const dateV = document.getElementById('post-date').value;
    const fileIn = document.getElementById('post-image');
    
    // Validar Carreras
    const chks = document.querySelectorAll('input[name="majors"]:checked');
    const majors = Array.from(chks).map(c=>c.value);
    if(majors.length===0) return showToast("Selecciona al menos una carrera", "error");

    // Función auxiliar para leer archivos
    const readFile = (file) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.readAsDataURL(file);
        });
    };

    // Procesar imágenes (Promise.all para leer multiples)
    let imagesArray = [];
    if(fileIn.files && fileIn.files.length > 0) {
        try {
            const promises = Array.from(fileIn.files).map(f => readFile(f));
            imagesArray = await Promise.all(promises);
        } catch (error) {
            console.error(error);
            return showToast("Error al procesar imágenes", "error");
        }
    }

    // Guardar
    posts.unshift({
        id: Date.now(), title, desc, category: cat, majors,
        date: dateV ? new Date(dateV).toISOString() : new Date().toISOString(),
        images: imagesArray, // Array de base64 strings
        likes: [], comments: []
    });

    localStorage.setItem('posts_final', JSON.stringify(posts));
    
    triggerConfetti();
    showToast("¡Publicación creada exitosamente!");
    
    closeModal('modal-create'); e.target.reset(); 
    document.getElementById('image-preview-area').innerHTML = '<i class="fa-solid fa-cloud-arrow-up upload-icon"></i><span class="upload-text">Clic para subir imágenes</span>';
    const maxLen = document.getElementById('post-desc').getAttribute('maxlength');
    document.getElementById('char-count').innerText = `0 / ${maxLen}`;
    
    renderFeed();
    initCarousel(); 
}

// Preview Multi Images
function previewMultipleImages(input) {
    const container = document.getElementById('image-preview-area');
    container.innerHTML = ''; 

    if (input.files && input.files.length > 0) {
        Array.from(input.files).forEach(file => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = document.createElement('img');
                img.src = e.target.result;
                img.className = 'preview-thumb';
                container.appendChild(img);
            };
            reader.readAsDataURL(file);
        });
    } else {
        container.innerHTML = '<i class="fa-solid fa-cloud-arrow-up upload-icon"></i><span class="upload-text">Clic para subir imágenes</span>';
    }
}

// --- HELPERS & UTILS ---
function getBadgeColor(c) {
    const map = { importantes:'#f59e0b', eventos:'#10b981', vacantes:'#ec4899', generales:'#4f46e5' };
    return map[c] || '#666';
}

function openImageViewer(src) {
    document.getElementById('lightbox-img').src = src;
    document.getElementById('image-viewer').style.display = 'flex';
}
function closeImageViewer() { document.getElementById('image-viewer').style.display='none'; }

// Auth
function login(r) { 
    currentUser=r; localStorage.setItem('currentUser',r); 
    closeModal('modal-login'); renderHeader(); renderFeed(); 
    showToast(`Bienvenido, ${r === 'admin' ? 'Administrador' : 'Alumno'}`);
}
function logout() { currentUser='guest'; localStorage.setItem('currentUser','guest'); renderHeader(); renderFeed(); }
function renderHeader() {
    const box = document.getElementById('auth-controls');
    if(currentUser==='admin') box.innerHTML=`<button class="btn-icon" onclick="openModal('modal-create')"><i class="fa-solid fa-plus"></i></button><button class="btn-icon" onclick="logout()"><i class="fa-solid fa-right-from-bracket"></i></button>`;
    else if(currentUser==='alumno') box.innerHTML=`<span style="font-weight:600;font-size:0.9rem">Alumno</span><button class="btn-icon" onclick="logout()"><i class="fa-solid fa-right-from-bracket"></i></button>`;
    else box.innerHTML=`<button class="btn" style="width:auto;padding:8px 20px" onclick="openModal('modal-login')">Acceder</button>`;
}

// Interacciones
function toggleLike(id) {
    if(currentUser==='guest') return showToast("Debes iniciar sesión", "error");
    const p = posts.find(x=>x.id===id);
    if(p.likes.includes(currentUser)) {
        p.likes = p.likes.filter(u=>u!==currentUser);
    } else {
        p.likes.push(currentUser);
        showToast("¡Te gusta esto!");
    }
    localStorage.setItem('posts_final', JSON.stringify(posts)); renderFeed();
}
function toggleComments(id) { document.getElementById(`comms-${id}`).classList.toggle('show'); }
function addComment(id) {
    if(currentUser==='guest') return showToast("Debes iniciar sesión", "error");
    const val = document.getElementById(`in-${id}`).value;
    if(!val) return;
    const p = posts.find(x=>x.id===id);
    p.comments.push({user:currentUser, text:val});
    localStorage.setItem('posts_final', JSON.stringify(posts)); renderFeed();
    document.getElementById(`comms-${id}`).classList.add('show');
}
function deletePost(id) { if(confirm("¿Eliminar?")) { posts=posts.filter(x=>x.id!==id); localStorage.setItem('posts_final', JSON.stringify(posts)); renderFeed(); initCarousel(); } }

// UI
function openModal(id) { document.getElementById(id).style.display='flex'; }
function closeModal(id) { document.getElementById(id).style.display='none'; }
function filterCategory(c, b) { currentFilter=c; document.querySelectorAll('.filter-btn').forEach(x=>x.classList.remove('active')); b.classList.add('active'); renderFeed(); }
function handleSearch() { searchQuery=document.getElementById('searchInput').value.toLowerCase(); renderFeed(); }
function toggleTheme() { document.body.dataset.theme = document.body.dataset.theme==='light'?'dark':'light'; }
window.onclick = (e) => { if(e.target.classList.contains('modal-overlay')) e.target.style.display='none'; }

// Toasts
function showToast(msg, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${msg}</span>`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
}

// Carrusel
function initCarousel() {
    const box = document.getElementById('hero-carousel');
    const highlights = posts.filter(p => p.category === 'importantes' || p.category === 'eventos').slice(0, 3);
    if(highlights.length === 0) {
        box.innerHTML = `<div style="text-align:center; color:white;"><h3>Bienvenido</h3><p>Explora las noticias abajo.</p></div>`;
        return;
    }
    let html = '';
    highlights.forEach((p, index) => {
        html += `
            <div class="carousel-item ${index === 0 ? 'active' : ''}" data-index="${index}">
                <span class="c-badge">${p.category}</span>
                <h2 class="c-title">${p.title}</h2>
                <p class="c-desc">${p.desc}</p>
                <button class="btn" style="margin-top:15px; background:white; color:var(--primary); width:auto; padding: 5px 15px;" onclick="document.getElementById('feed-grid').scrollIntoView({behavior:'smooth'})">Leer más</button>
            </div>
        `;
    });
    box.innerHTML = html;
    if(window.carouselInterval) clearInterval(window.carouselInterval);
    let current = 0;
    window.carouselInterval = setInterval(() => {
        const items = document.querySelectorAll('.carousel-item');
        if(items.length > 0) {
            items[current].classList.remove('active');
            current = (current + 1) % items.length;
            items[current].classList.add('active');
        }
    }, 5000);
}

// Avatares
function getAvatarColor(name) {
    const colors = ['#f59e0b', '#10b981', '#ec4899', '#6366f1', '#3b82f6', '#8b5cf6', '#f43f5e'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
}
function createAvatarHTML(username) {
    const initial = username.charAt(0);
    const color = getAvatarColor(username);
    return `<div class="avatar-circle" style="background: ${color}">${initial}</div>`;
}

// Contador
function updateCounter(input) {
    const count = input.value.length;
    const max = input.getAttribute('maxlength');
    const counterDisplay = document.getElementById('char-count');
    counterDisplay.innerText = `${count} / ${max}`;
    if(count >= max) counterDisplay.classList.add('limit');
    else counterDisplay.classList.remove('limit');
}

// Scroll & Confeti
function checkScroll() {
    const cards = document.querySelectorAll('.card');
    const triggerBottom = window.innerHeight * 0.9;
    cards.forEach(card => {
        const cardTop = card.getBoundingClientRect().top;
        if(cardTop < triggerBottom) card.classList.add('visible');
    });
    const btn = document.getElementById('scroll-top');
    if(window.scrollY > 300) btn.classList.add('visible');
    else btn.classList.remove('visible');
}
function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

function triggerConfetti() {
    var duration = 2000; var animationEnd = Date.now() + duration;
    var defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 9999 };
    function randomInOut(min, max) { return Math.random() * (max - min) + min; }
    var interval = setInterval(function() {
        var timeLeft = animationEnd - Date.now();
        if (timeLeft <= 0) return clearInterval(interval);
        var particleCount = 50 * (timeLeft / duration);
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInOut(0.1, 0.3), y: Math.random() - 0.2 } }));
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInOut(0.7, 0.9), y: Math.random() - 0.2 } }));
    }, 250);
}

// Init
window.addEventListener('scroll', checkScroll);
getWeather(); renderHeader(); renderFeed(); initCarousel();