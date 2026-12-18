(() => {
  const landing = document.getElementById('landing-view');
  const app = document.getElementById('app-view');
  const modal = document.getElementById('modal');
  const toast = document.getElementById('toast');
  const activity = [];
  let serverActivity = [];
  let linkedDevices = [];
  let selectedDeviceId = null;
  let toastTimer;
  let pairingPollTimer = null;
  let pairingBaselineCount = 0;
  let deviceMap = null;
  let deviceMarker = null;
  const addressCache = new Map();
  const placesCache = new Map();
  let locationRows = [];
  let selectedLocationRow = null;
  let selectedNearbyPlaces = [];
  let selectedLocationRoutes = {};
  const modalCopy = {
    pairing: ['Associer votre téléphone Android', 'Saisissez ce code dans le connecteur ANTIVOL PREMIUM installé sur votre appareil.'],
    login: ['Connexion à ANTIVOL PREMIUM', 'Connectez-vous à votre espace sécurisé ou créez votre compte propriétaire.'],
    notify: ['Accès gratuit', 'La création de compte et l’utilisation de l’espace personnel sont gratuites pendant la phase de lancement.'],
    addDevice: ['Association du connecteur Android', 'Le site génère automatiquement un code à usage unique. Ouvrez l’application ANTIVOL PREMIUM sur votre Android, collez ce code, puis confirmez l’association. Accordez ensuite les autorisations demandées.'],
    lock: ['Verrouillage du téléphone', 'Associez votre téléphone et activez l’autorisation Android de verrouillage pour utiliser cette commande.'],
    sound: ['Faire sonner le téléphone', 'Le téléphone doit être associé, connecté et autorisé à recevoir les commandes.'],
    report: ['Déclarer une perte ou un vol', 'Confirmez cette action pour créer un dossier et lancer les actions autorisées sur votre téléphone associé.'],
    help: ['Centre d’aide en préparation', 'Le support client sera ajouté au lancement du service.'],
    notifications: ['Aucune notification', 'Les notifications de votre appareil apparaîtront ici lorsque le connecteur Android sera associé.']
  };
  function showModal(key) {
    const copy = modalCopy[key] || modalCopy.login;
    const authPanel = document.getElementById('auth-panel');
    const pairPanel = document.getElementById('pair-panel');
    const copyPanel = document.getElementById('modal-copy');
    const defaultActions = document.getElementById('default-modal-actions');
    authPanel.classList.add('hidden');
    pairPanel.classList.add('hidden');
    copyPanel.classList.remove('hidden');
    defaultActions.classList.remove('hidden');
    document.getElementById('modal-title').textContent = copy[0];
    document.getElementById('modal-message').textContent = copy[1];
    if ((key === 'login' || key === 'signup') && window.ANTIVOL_CLOUD?.isConfigured) {
      authPanel.classList.remove('hidden');
      copyPanel.classList.add('hidden');
      defaultActions.classList.add('hidden');
      document.getElementById('auth-feedback').textContent = '';
      setAuthMode(key === 'signup' ? 'signup' : 'signin');
    }
    if (key === 'pairing' && window.ANTIVOL_CLOUD?.isConfigured) {
      pairPanel.classList.remove('hidden');
      defaultActions.classList.add('hidden');
    }
    document.getElementById('modal').classList.remove('hidden');
  }
  async function openPairing() {
    if (!window.ANTIVOL_CLOUD?.isConfigured) { showModal('addDevice'); return; }
    try {
      const session = await window.ANTIVOL_CLOUD.getSession();
      if (!session) { showModal('login'); document.getElementById('modal-message').textContent = 'Connectez-vous pour générer un code d’association pour votre téléphone.'; return; }
      const existing = await window.ANTIVOL_CLOUD.listDevices();
      pairingBaselineCount = Array.isArray(existing.devices) ? existing.devices.length : 0;
      document.getElementById('pairing-code-display').textContent = '— — — — — — — — — —';
      document.getElementById('pair-feedback').textContent = '';
      showModal('pairing');
      await generatePairingCode();
    } catch (error) {
      showModal('addDevice');
      showToast(error.message || 'Connexion au serveur impossible.');
    }
  }
  async function generatePairingCode() {
    const feedback = document.getElementById('pair-feedback');
    feedback.textContent = 'Génération du code…';
    try {
      const result = await window.ANTIVOL_CLOUD.createPairingCode();
      window.antivolPairingCode = result.pairing_code;
      document.getElementById('pairing-code-display').textContent = result.pairing_code.match(/.{1,2}/g).join(' ');
      feedback.textContent = 'Code valable 10 minutes. Saisissez-le dans l’application Android puis appuyez sur « Confirmer le code et associer mon téléphone ». En attente de confirmation…';
      if (pairingPollTimer) clearInterval(pairingPollTimer);
      pairingPollTimer = setInterval(async () => {
        try {
          const state = await window.ANTIVOL_CLOUD.listDevices();
          const devices = Array.isArray(state.devices) ? state.devices : [];
          if (devices.length > pairingBaselineCount) {
            clearInterval(pairingPollTimer); pairingPollTimer = null;
            feedback.textContent = '✓ ASSOCIATION RÉUSSIE — votre téléphone est maintenant relié à votre compte.';
            showToast('Téléphone associé avec succès.');
            await refreshDevices();
          }
        } catch (_) { /* Le prochain contrôle réessaiera. */ }
      }, 4000);
    } catch (error) {
      feedback.textContent = error.message || 'Impossible de générer le code.';
    }
  }
  function setAuthMode() {
    const feedback = document.getElementById('auth-feedback');
    if (feedback) feedback.textContent = '';
  }

  async function finishAuthentication(message, authProvider = 'email', fullName = '') {
    try {
      await window.ANTIVOL_CLOUD.saveProfile({ fullName, authProvider });
      const user = await window.ANTIVOL_CLOUD.getUser();
      updateAccountDisplay(user);
    } catch (error) {
      console.warn('Profil ANTIVOL PREMIUM non synchronisé:', error);
    }
    closeModal();
    showToast(message);
    if (!landing.classList.contains('hidden')) openDemo();
    else await refreshDevices();
  }

  function updateAccountDisplay(user) {
    const headerActions = document.getElementById('header-actions');
    if (headerActions) headerActions.innerHTML = user ? '<button class="btn btn-primary btn-small" data-action="demo">Mon espace <span aria-hidden="true">→</span></button>' : '<button class="btn btn-quiet" data-action="login">Se connecter</button><button class="btn btn-primary btn-small" data-action="signup">Créer un compte <span aria-hidden="true">↗</span></button>';
    document.querySelectorAll('[data-action="signup"], [data-action="login"], [data-action="demo"]').forEach(button => {
      if (user && (button.dataset.action === 'signup' || button.dataset.action === 'login')) { button.dataset.action = 'demo'; button.textContent = 'Accéder à mon espace'; }
      else if (!user && button.dataset.action === 'demo' && /accéder à mon espace/i.test(button.textContent)) { button.dataset.action = 'signup'; button.textContent = 'Créer mon compte gratuitement'; }
    });
    const name = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Mon compte';
    const label = document.querySelector('.profile-mini strong');
    const sub = document.querySelector('.profile-mini small');
    const avatar = document.querySelector('.profile-mini .avatar');
    if (label) label.textContent = name;
    if (sub) sub.textContent = user?.email || 'Compte connecté';
    if (avatar) avatar.textContent = String(name).trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase() || 'AP';
    const accountName = document.getElementById('account-name');
    const accountEmail = document.getElementById('account-email');
    const accountAvatar = document.getElementById('account-avatar');
    if (accountName) accountName.textContent = name;
    if (accountEmail) accountEmail.textContent = user?.email || 'Aucune adresse disponible';
    if (accountAvatar) accountAvatar.textContent = String(name).trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase() || 'AP';
  }

  function explainAuthError(error) {
    const message = error?.message || 'Connexion Google impossible.';
    if (/provider.*disabled|google.*disabled/i.test(message)) return 'La connexion Google doit être activée dans Supabase Auth avec vos identifiants OAuth Google.';
    if (/popup|blocked/i.test(message)) return 'Autorisez l’ouverture de la page Google puis réessayez.';
    return message;
  }

  async function handleGoogleAuth() {
    const feedback = document.getElementById('auth-feedback');
    feedback.textContent = 'Ouverture de la connexion Google…';
    try {
      const result = await window.ANTIVOL_CLOUD.signInGoogle();
      if (result.error) throw result.error;
      // Supabase redirige le navigateur vers Google.
    } catch (error) {
      feedback.textContent = explainAuthError(error);
    }
  }
  function closeModal() { modal.classList.add('hidden'); if (pairingPollTimer) { clearInterval(pairingPollTimer); pairingPollTimer = null; } }
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  }
  let openingDashboard = false;
  async function openDemo() {
    if (openingDashboard || !app.classList.contains('hidden')) return;
    if (!window.ANTIVOL_CLOUD?.isConfigured) {
      showToast('Le serveur ANTIVOL PREMIUM n’est pas configuré.');
      return;
    }
    openingDashboard = true;
    try {
      const session = await window.ANTIVOL_CLOUD.getSession().catch(() => null);
      if (!session?.user) {
        showModal('login');
        const intro = document.querySelector('.auth-intro');
        if (intro) intro.textContent = 'Connectez-vous avec Google pour ouvrir votre espace personnel.';
        return;
      }
      landing.classList.add('hidden');
      app.classList.remove('hidden');
      window.scrollTo({top:0, behavior:'smooth'});
      switchTab('overview');
      history.replaceState(null, '', '#demo');
      await refreshDevices();
      await refreshActivity();
      refreshLocationHistory();
      refreshPhotoGallery();
    } finally {
      openingDashboard = false;
    }
  }
  function openHome() {
    app.classList.add('hidden');
    landing.classList.remove('hidden');
    window.scrollTo({top:0, behavior:'smooth'});
    history.replaceState(null, '', '#top');
  }
  function switchTab(tab) {
    document.querySelectorAll('.tab-panel').forEach(el => el.classList.add('hidden'));
    const panel = document.getElementById(`panel-${tab}`);
    if (panel) panel.classList.remove('hidden');
    document.querySelectorAll('.side-link').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
    const titles = {overview:'Vue d’ensemble', devices:'Mes appareils', activity:'Activité', settings:'Suivi GPS', photos:'Galerie photo', subscription:'Abonnement', account:'Mon compte'};
    document.getElementById('crumb-title').textContent = titles[tab] || titles.overview;
    document.getElementById('dashboard-title').textContent = ({overview:'Bonjour, bienvenue.',devices:'Vos appareils.',activity:'Votre historique.',settings:'Réglages de localisation.',subscription:'Votre abonnement.',account:'Votre compte personnel.',photos:'Vos photos sécurisées.'})[tab] || titles[tab];
    if (tab === 'photos') refreshPhotoGallery();
  }
  function renderActivity() {
    const target = document.getElementById('activity-list');
    const full = document.getElementById('full-activity-list');
    const items = [...activity, ...serverActivity];
    const html = items.length ? items.map(item => `<div class="activity-item"><span class="activity-icon">${item.icon}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></div><time>${escapeHtml(item.time)}</time></div>`).join('') : '<div class="empty-activity"><span>◷</span><div><strong>Aucune activité pour le moment</strong><small>Les événements apparaîtront ici lorsque le connecteur Android sera associé.</small></div></div>';
    target.innerHTML = html;
    full.innerHTML = html;
  }
  function addActivity(title, detail, icon='⌁') {
    const now = new Date();
    const time = now.toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'});
    activity.unshift({title, detail, icon, time});
    renderActivity();
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>\"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[char]));
  }
  async function reverseGeocode(latitude, longitude) {
    const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
    if (addressCache.has(cacheKey)) return addressCache.get(cacheKey);
    const apiKey = window.ANTIVOL_CONFIG?.geoapifyApiKey;
    if (!apiKey) return 'Adresse détaillée : clé Geoapify à configurer';
    const url = new URL('https://api.geoapify.com/v1/geocode/reverse');
    url.search = new URLSearchParams({ lat: String(latitude), lon: String(longitude), format: 'json', lang: 'fr', apiKey }).toString();
    const response = await fetch(url.toString());
    if (!response.ok) throw new Error(`Géocodage indisponible (${response.status})`);
    const data = await response.json();
    const result = data.results?.[0];
    if (!result) return 'Adresse non disponible pour cette position';
    const address = [result.housenumber, result.street].filter(Boolean).join(' ');
    const parts = [address || result.address_line1, result.suburb || result.district || result.county, result.city || result.state, result.country].filter(Boolean);
    const formatted = [...new Set(parts)].join(' · ') || result.formatted || 'Adresse non disponible';
    addressCache.set(cacheKey, formatted);
    return formatted;
  }
  function geoapifyKey() { return String(window.ANTIVOL_CONFIG?.geoapifyApiKey || '').trim(); }
  function distanceMeters(lat1, lon1, lat2, lon2) {
    const rad = value => value * Math.PI / 180;
    const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }
  function formatDistance(meters) { return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1).replace('.', ',')} km`; }
  function locationDate(value) { return value ? new Date(value).toLocaleString('fr-FR', { dateStyle:'medium', timeStyle:'medium' }) : 'Non renseignée'; }
  async function fetchNearbyPlaces(latitude, longitude) {
    const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
    if (placesCache.has(cacheKey)) return placesCache.get(cacheKey);
    const apiKey = geoapifyKey();
    if (!apiKey) throw new Error('Clé Geoapify manquante : configurez geoapifyApiKey pour activer les lieux proches et les itinéraires.');
    const url = new URL('https://api.geoapify.com/v2/places');
    url.search = new URLSearchParams({
      categories: 'commercial,service,healthcare,education,accommodation,catering,public_transport,building',
      filter: `circle:${longitude},${latitude},350`,
      bias: `proximity:${longitude},${latitude}`,
      limit: '15', lang: 'fr', apiKey
    }).toString();
    const response = await fetch(url.toString());
    if (!response.ok) throw new Error(`Recherche des lieux proches impossible (${response.status}).`);
    const data = await response.json();
    const places = (data.features || []).map(feature => {
      const props = feature.properties || {};
      const coords = feature.geometry?.coordinates || [];
      const lon = Number(props.lon ?? (feature.geometry?.type === 'Point' ? coords[0] : NaN));
      const lat = Number(props.lat ?? (feature.geometry?.type === 'Point' ? coords[1] : NaN));
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      const name = String(props.name || props.address_line1 || '').trim();
      return {
        place_id: String(props.place_id || `${lat.toFixed(6)},${lon.toFixed(6)}`),
        name: name || 'Repère cartographique sans nom',
        address: String(props.formatted || props.address_line2 || props.address_line1 || '').slice(0, 300),
        lat, lon, distance_m: distanceMeters(latitude, longitude, lat, lon),
        categories: Array.isArray(props.categories) ? props.categories.slice(0, 6) : []
      };
    }).filter(Boolean).sort((a,b) => a.distance_m - b.distance_m).slice(0, 12);
    placesCache.set(cacheKey, places);
    return places;
  }
  async function fetchWalkingRoute(origin, destination) {
    const apiKey = geoapifyKey();
    if (!apiKey) throw new Error('Clé Geoapify manquante : activez l’API Routing.');
    const url = new URL('https://api.geoapify.com/v1/routing');
    url.search = new URLSearchParams({
      waypoints: `${origin.latitude},${origin.longitude}|${destination.lat},${destination.lon}`,
      mode: 'walk', details: 'instruction_details', lang: 'fr', units: 'metric', apiKey
    }).toString();
    const response = await fetch(url.toString());
    if (!response.ok) throw new Error(`Calcul de l’itinéraire impossible (${response.status}).`);
    const data = await response.json();
    const feature = data.features?.[0];
    if (!feature?.geometry) throw new Error('Aucun itinéraire cartographique disponible entre ces deux points.');
    const leg = feature.properties?.legs?.[0] || {};
    const steps = (leg.steps || []).map(step => {
      const instruction = step.instruction?.text || step.instruction || step.name || '';
      return { text: String(instruction).trim(), distance_m: Number(step.distance) || 0 };
    }).filter(step => step.text);
    return {
      geojson: { type:'Feature', geometry:feature.geometry, properties:{} },
      instructions: steps,
      total_distance_m: Number(leg.distance ?? feature.properties?.distance) || 0,
      total_time_s: Number(leg.time ?? feature.properties?.time) || 0
    };
  }
  async function persistLocationEnrichment(row, address, places, routes) {
    if (!row?.id || !window.ANTIVOL_CLOUD?.isConfigured) return;
    const device = linkedDevices.find(item => item.id === selectedDeviceId) || linkedDevices[0];
    if (!device) return;
    try {
      await window.ANTIVOL_CLOUD.saveLocationEnrichment({
        device_id: device.id, location_id: row.id, address_text: address || '',
        nearby_places: places || [], routes: routes || {}
      });
      row.enrichment = { ...(row.enrichment || {}), address_text:address, nearby_places:places, routes, updated_at:new Date().toISOString() };
    } catch (error) { console.warn('Enrichissement GPS non sauvegardé:', error); }
  }
  function clearWalkingRoute() {
    if (!deviceMap) return;
    const clear = () => { const source = deviceMap?.getSource('antivol-walking-route'); if (source) source.setData({ type:'FeatureCollection', features:[] }); };
    if (deviceMap.isStyleLoaded()) clear(); else deviceMap.once('load', clear);
  }
  function drawWalkingRoute(route) {
    if (!deviceMap || !route?.geojson) return;
    const apply = () => {
      if (!deviceMap || !deviceMap.isStyleLoaded()) return;
      const source = deviceMap.getSource('antivol-walking-route');
      if (source) source.setData(route.geojson);
      else {
        deviceMap.addSource('antivol-walking-route', { type:'geojson', data:route.geojson });
        deviceMap.addLayer({ id:'antivol-walking-route-line', type:'line', source:'antivol-walking-route', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#1769e0','line-width':5,'line-opacity':0.9} });
      }
      const rawCoords = route.geojson.geometry?.coordinates || [];
      const coords = route.geojson.geometry?.type === 'MultiLineString' ? rawCoords.flat() : rawCoords;
      if (coords.length > 1 && Array.isArray(coords[0]) && typeof coords[0][0] === 'number') {
        const bounds = coords.reduce((b, point) => b.extend(point), new maplibregl.LngLatBounds(coords[0], coords[0]));
        deviceMap.fitBounds(bounds, { padding:55, maxZoom:17, duration:700 });
      }
    };
    if (deviceMap.isStyleLoaded()) apply(); else deviceMap.once('load', apply);
  }
  function renderRouteInstructions(route, place) {
    const target = document.getElementById('route-instructions'); if (!target) return;
    if (!route?.instructions?.length) {
      target.innerHTML = '<p class="geo-muted">Le fournisseur cartographique n’a pas retourné d’instructions détaillées pour cet itinéraire. Aucune direction n’est inventée.</p>';
      return;
    }
    const duration = route.total_time_s ? `${Math.max(1, Math.round(route.total_time_s / 60))} min` : '';
    const origin = selectedLocationRow;
    const external = origin ? new URL('https://www.openstreetmap.org/directions') : null;
    if (external) { external.searchParams.set('engine', 'fossgis_osrm_foot'); external.searchParams.set('route', `${origin.latitude},${origin.longitude};${place.lat},${place.lon}`); }
    target.innerHTML = `<div class="route-summary"><strong>Vers ${escapeHtml(place.name)}</strong><span>${route.total_distance_m ? formatDistance(route.total_distance_m) : ''} ${duration ? '· '+duration : ''}</span></div><ol class="route-steps">${route.instructions.map(step => `<li><span>${escapeHtml(step.text)}</span><small>${step.distance_m ? formatDistance(step.distance_m) : ''}</small></li>`).join('')}</ol>${external ? `<p class="route-external"><a href="${escapeHtml(external.toString())}" target="_blank" rel="noopener">Ouvrir l’itinéraire dans OpenStreetMap ↗</a></p>` : ''}`;
  }
  async function showLocationDetails(indexOrRow) {
    const row = typeof indexOrRow === 'number' ? locationRows[indexOrRow] : indexOrRow;
    const meta = document.getElementById('location-enrichment-meta');
    const placesTarget = document.getElementById('nearby-places');
    const routeTarget = document.getElementById('route-instructions');
    if (!row || !meta || !placesTarget || !routeTarget) return;
    selectedLocationRow = row;
    selectedNearbyPlaces = [];
    selectedLocationRoutes = row.enrichment?.routes || {};
    meta.innerHTML = '<p class="geo-muted">Analyse du relevé GPS…</p>';
    placesTarget.innerHTML = '<p class="geo-muted">Recherche des lieux proches…</p>';
    routeTarget.innerHTML = '<p class="geo-muted">Choisissez un lieu pour calculer un itinéraire piéton.</p>';
    const lat = Number(row.latitude), lon = Number(row.longitude);
    showDeviceMap(lat, lon);
    clearWalkingRoute();
    let address = row.enrichment?.address_text || '';
    let places = Array.isArray(row.enrichment?.nearby_places) ? row.enrichment.nearby_places : [];
    try {
      if (!address) address = await reverseGeocode(lat, lon);
      if (!places.length) places = await fetchNearbyPlaces(lat, lon);
      selectedNearbyPlaces = places;
      meta.innerHTML = `<div class="location-address"><strong>Lieu identifié</strong><p>${escapeHtml(address || 'Adresse non confirmée par la cartographie')}</p></div><div class="location-facts"><span><b>Précision GPS</b> ± ${row.accuracy_m == null ? 'inconnue' : `${Math.round(row.accuracy_m)} m`}</span><span><b>Source</b> ${escapeHtml(String(row.provider || 'unknown').toUpperCase())}</span><span><b>Relevé effectué</b> ${escapeHtml(locationDate(row.captured_at))}</span><span><b>Reçu par le serveur</b> ${escapeHtml(locationDate(row.received_at))}</span></div>`;
      if (!places.length) placesTarget.innerHTML = '<p class="geo-muted">Aucun établissement nommé n’a été trouvé dans le rayon cartographique de 350 mètres.</p>';
      else placesTarget.innerHTML = places.map((place, i) => `<div class="nearby-place"><div><strong>${escapeHtml(place.name)}</strong><small>${escapeHtml(place.address || (place.categories || []).slice(0,2).join(' · '))}</small><span>À ${formatDistance(place.distance_m)} à vol d’oiseau du point GPS</span></div><button class="btn btn-outline btn-small" data-action="build-route" data-place-index="${i}">Itinéraire</button></div>`).join('');
      await persistLocationEnrichment(row, address, places, selectedLocationRoutes);
      const rowIndex = locationRows.indexOf(row);
      const historyTitle = document.querySelector(`.location-history-item button[data-location-index="${rowIndex}"]`)?.closest('.location-history-item')?.querySelector('strong');
      if (historyTitle) historyTitle.textContent = address || 'Adresse non confirmée';
    } catch (error) {
      meta.innerHTML = `<p class="geo-error">${escapeHtml(error.message || 'Informations cartographiques indisponibles.')}</p><div class="location-facts"><span><b>Précision GPS</b> ± ${row.accuracy_m == null ? 'inconnue' : `${Math.round(row.accuracy_m)} m`}</span><span><b>Source</b> ${escapeHtml(String(row.provider || 'unknown').toUpperCase())}</span><span><b>Relevé effectué</b> ${escapeHtml(locationDate(row.captured_at))}</span><span><b>Reçu par le serveur</b> ${escapeHtml(locationDate(row.received_at))}</span></div>`;
      placesTarget.innerHTML = `<p class="geo-muted">${escapeHtml(error.message || 'Lieux proches indisponibles.')}</p>`;
    }
  }
  async function buildRouteToNearbyPlace(index) {
    const place = selectedNearbyPlaces[index], row = selectedLocationRow;
    const target = document.getElementById('route-instructions');
    if (!place || !row || !target) return;
    target.innerHTML = '<p class="geo-muted">Calcul de l’itinéraire piéton…</p>';
    try {
      let route = selectedLocationRoutes[place.place_id];
      if (!route) {
        route = await fetchWalkingRoute({ latitude:Number(row.latitude), longitude:Number(row.longitude) }, place);
        selectedLocationRoutes = { ...selectedLocationRoutes, [place.place_id]:route };
        await persistLocationEnrichment(row, row.enrichment?.address_text || '', selectedNearbyPlaces, selectedLocationRoutes);
      }
      drawWalkingRoute(route);
      renderRouteInstructions(route, place);
    } catch (error) {
      target.innerHTML = `<p class="geo-error">${escapeHtml(error.message || 'Itinéraire indisponible.')}</p>`;
    }
  }

  async function showDeviceMap(latitude, longitude) {
    const target = document.getElementById('device-map');
    if (!target || !window.maplibregl) {
      const key = document.getElementById('map-key');
      if (key) key.textContent = 'La bibliothèque cartographique n’a pas pu être chargée. Vérifiez votre connexion.';
      return;
    }
    const point = [longitude, latitude];
    try {
      if (!deviceMap) {
        target.innerHTML = '';
        deviceMap = new maplibregl.Map({
          container: target,
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: point,
          zoom: 16,
          attributionControl: true,
          cooperativeGestures: true
        });
        deviceMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        deviceMarker = new maplibregl.Marker({ color: '#2878ed' }).setLngLat(point).setPopup(new maplibregl.Popup({ offset: 24 }).setText('Dernière position reçue du téléphone')).addTo(deviceMap);
        deviceMap.on('error', event => console.warn('Erreur de carte OpenFreeMap:', event.error || event));
      } else {
        deviceMarker.setLngLat(point);
        deviceMap.flyTo({ center: point, zoom: Math.max(deviceMap.getZoom(), 16), essential: true });
      }
      const address = await reverseGeocode(latitude, longitude).catch(() => 'Position reçue · adresse détaillée momentanément indisponible');
      const key = document.getElementById('map-key');
      if (key) key.textContent = address;
      deviceMarker.setPopup(new maplibregl.Popup({ offset: 24 }).setText(address));
      setTimeout(() => deviceMap?.resize(), 120);
    } catch (error) {
      console.error('Carte de localisation indisponible:', error);
      const key = document.getElementById('map-key');
      if (key) key.textContent = 'La carte ne peut pas être chargée pour le moment. Réessayez lorsque la connexion sera rétablie.';
    }
  }
  async function refreshDevices() {
    if (!window.ANTIVOL_CLOUD?.isConfigured) return;
    try {
      const session = await window.ANTIVOL_CLOUD.getSession();
      if (!session) return;
      const result = await window.ANTIVOL_CLOUD.listDevices();
      linkedDevices = Array.isArray(result.devices) ? result.devices : [];
      if (!linkedDevices.some(device => device.id === selectedDeviceId)) selectedDeviceId = linkedDevices[0]?.id || null;
      const selectedDevice = linkedDevices.find(device => device.id === selectedDeviceId) || linkedDevices[0];
      if (selectedDevice?.location_interval_minutes && document.getElementById('location-interval')) document.getElementById('location-interval').value = String(selectedDevice.location_interval_minutes);
      const mode = document.querySelector('.demo-mode');
      if (mode) mode.textContent = 'BACKEND CONNECTÉ';
      const warning = document.querySelector('.demo-warning');
      if (warning) warning.classList.add('hidden');
      const footer = document.querySelector('.dash-footer');
      if (footer) footer.textContent = 'ANTIVOL PREMIUM · Informations synchronisées avec vos appareils associés.';
      const count = linkedDevices.length;
      const badge = document.querySelector('.side-link[data-tab="devices"] b');
      if (badge) badge.textContent = String(count);
      const overviewHeading = document.querySelector('#panel-overview .overview-top h2');
      if (overviewHeading) overviewHeading.textContent = count === 1 ? 'Un appareil associé' : `${count} appareil(s) associé(s)`;
      const first = linkedDevices.find(device => device.id === selectedDeviceId) || linkedDevices[0];
      if (!first) {
        document.getElementById('device-status').textContent = 'AUCUN APPAREIL';
        document.getElementById('position-stat').textContent = 'Indisponible';
        document.getElementById('network-stat').textContent = 'Non associé';
        document.getElementById('sync-stat').textContent = '—';
        const mapKey = document.getElementById('map-key');
        const mapLink = document.getElementById('map-location-link');
        if (mapKey) mapKey.textContent = 'Aucune position reçue';
        if (mapLink) mapLink.classList.add('hidden');
        const title = document.querySelector('.phone-title-row h3');
        if (title) title.textContent = 'Aucun téléphone associé';
        const detail = document.querySelector('#panel-devices .device-detail-card');
        if (detail) detail.innerHTML = '<div class="device-detail-head"><div class="phone-icon large">▣</div><div><h3>Aucun téléphone associé</h3><p>Connecteur Android en attente</p><span class="status-chip">À CONFIGURER</span></div></div><div class="notice-inline">Appuyez sur « Ajouter un appareil » pour générer un code de liaison valable 10 minutes.</div>';
        return;
      }
      const lastSeenMs = first.last_seen_at ? Date.parse(first.last_seen_at) : NaN;
      const isOnline = Number.isFinite(lastSeenMs) && Date.now() - lastSeenMs < 180000;
      document.getElementById('device-status').textContent = first.status === 'lost' ? 'MODE PERTE' : isOnline ? 'CONNECTÉ' : 'ASSOCIÉ · HORS LIGNE';
      const latitude = Number(first.last_latitude);
      const longitude = Number(first.last_longitude);
      const hasLocation = Number.isFinite(latitude) && Number.isFinite(longitude) && first.last_latitude !== null && first.last_longitude !== null;
      document.getElementById('position-stat').textContent = hasLocation ? 'Position reçue' : 'Indisponible';
      if (hasLocation) showDeviceMap(latitude, longitude);
      document.getElementById('network-stat').textContent = first.last_network_type ? `${first.last_network_type.toUpperCase()} · ${Number.isFinite(lastSeenMs) && Date.now() - lastSeenMs < 180000 ? 'EN LIGNE' : 'DERNIER CONTACT'}` : (Number.isFinite(lastSeenMs) && Date.now() - lastSeenMs < 180000 ? 'En ligne récemment' : 'Pas de contact récent');
      document.getElementById('sync-stat').textContent = first.last_seen_at ? new Date(first.last_seen_at).toLocaleString('fr-FR') : 'Jamais';
      const mapKey = document.getElementById('map-key');
      const mapLink = document.getElementById('map-location-link');
      if (mapKey && !hasLocation) mapKey.textContent = 'Aucune position transmise par le téléphone';
      if (mapLink && hasLocation) {
        mapLink.href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
        mapLink.classList.remove('hidden');
      } else if (mapLink) mapLink.classList.add('hidden');
      const title = document.querySelector('.phone-title-row h3');
      if (title) title.textContent = first.device_name || first.model || 'Mon téléphone Android';
      const detail = document.querySelector('#panel-devices .device-detail-card');
      if (detail) detail.innerHTML = `<div class="device-detail-head"><div class="phone-icon large">▣</div><div><h3>${escapeHtml(first.device_name || first.model || 'Téléphone Android')}</h3><p>Android · ${escapeHtml(first.manufacturer || '')} ${escapeHtml(first.model || '')}</p><span class="status-chip">${escapeHtml(first.status === 'lost' ? 'MODE PERTE' : 'ASSOCIÉ')}</span></div></div><div class="detail-grid"><div><small>CONNECTEUR</small><strong>Associé</strong></div><div><small>DERNIÈRE POSITION</small><strong>${first.last_location_at ? new Date(first.last_location_at).toLocaleString('fr-FR') : 'Aucune'}</strong></div><div><small>DERNIER CONTACT</small><strong>${first.last_seen_at ? new Date(first.last_seen_at).toLocaleString('fr-FR') : 'Aucun'}</strong></div><div><small>RÉSEAU</small><strong>${escapeHtml(first.last_network_type || 'Inconnu')}${first.last_wifi_ssid ? ' · '+escapeHtml(first.last_wifi_ssid) : ''}</strong></div><div><small>BATTERIE</small><strong>${first.last_battery_percent == null ? 'Inconnue' : first.last_battery_percent+' %'}</strong></div><div><small>GPS</small><strong>${first.last_gps_enabled == null ? 'Inconnu' : first.last_gps_enabled ? 'Activé' : 'Désactivé'}</strong></div><div><small>FRÉQUENCE GPS</small><strong>${first.location_interval_minutes || 10} min</strong></div></div><div class="notice-inline">Les informations réseau, batterie et autorisations sont actualisées lorsque le téléphone est allumé et connecté. Les informations Wi-Fi peuvent être limitées par Android.</div><div class="device-picker"><label for="active-device-select">Téléphone sélectionné (${linkedDevices.length} associé(s))</label><select id="active-device-select" class="device-picker-select">${linkedDevices.map(device => `<option value="${escapeHtml(device.id)}" ${device.id === first.id ? 'selected' : ''}>${escapeHtml(device.device_name || device.model || 'Téléphone Android')} · ${device.status === 'lost' ? 'Mode perte' : 'Associé'}</option>`).join('')}</select></div><button class="btn btn-outline" data-action="unlink-device" data-device-id="${escapeHtml(first.id)}">Dissocier cet appareil</button>`;
    } catch (error) {
      showToast(error.message || 'Impossible de charger les appareils.');
    }
  }
  async function unlinkDevice(deviceId) {
    if (!deviceId || !window.confirm('Dissocier ce téléphone de votre compte ? Il ne recevra plus les commandes de cet espace.')) return;
    try {
      await window.ANTIVOL_CLOUD.unlinkDevice(deviceId);
      addActivity('Téléphone dissocié', 'L’association avec ce compte a été révoquée.', '✓');
      showToast('Téléphone dissocié.');
      await refreshDevices();
    } catch (error) { showToast(error.message || 'Impossible de dissocier cet appareil.'); }
  }
  const pendingRemoteActions = new Set();
  async function runDemoAction(action) {
    if (!window.ANTIVOL_CLOUD?.isConfigured) {
      showToast('Le serveur n’est pas configuré.');
      return;
    }
    const session = await window.ANTIVOL_CLOUD.getSession().catch(() => null);
    if (!session?.user) { showModal('login'); return; }
    if (!linkedDevices.length) {
      showToast('Associez d’abord votre téléphone Android.');
      await openPairing();
      return;
    }
    const device = linkedDevices.find(item => item.id === selectedDeviceId) || linkedDevices[0];
    const actionKey = `${device.id}:${action}`;
    if (pendingRemoteActions.has(actionKey)) { showToast('Cette commande est déjà en cours d’envoi. Patientez quelques secondes.'); return; }
    if (action === 'report' && !window.confirm('Confirmez-vous la déclaration de vol ? Un dossier sera créé et des commandes de localisation et de verrouillage seront mises en attente.')) return;
    if (action === 'photo' && !window.confirm('Déclencher un selfie frontal sur votre téléphone associé ? La capture est lancée par le propriétaire, sans appui sur le déclencheur du téléphone. Elle nécessite que la caméra soit autorisée et que le mode caméra de protection soit actif. Android conserve son indicateur de confidentialité.')) return;
    if (action === 'lock' && !window.confirm('Confirmez-vous le verrouillage de votre propre téléphone associé ?')) return;
    pendingRemoteActions.add(actionKey);
    try {
      if (action === 'report') {
        const result = await window.ANTIVOL_CLOUD.reportLost(device.id, 'stolen');
        addActivity('Téléphone déclaré volé', 'Dossier créé. Les commandes de protection ont été transmises au serveur.', '!');
        showToast(result.message || 'Dossier de vol créé.');
      } else {
        await window.ANTIVOL_CLOUD.sendCommand(device.id, action === 'lock' ? 'LOCK_NOW' : action === 'sound' ? 'PLAY_ALARM' : action === 'stop-sound' ? 'STOP_ALARM' : action === 'photo' ? 'REQUEST_PHOTO' : 'REQUEST_LOCATION');
        const result = await window.ANTIVOL_CLOUD.lastCommandResult;
        const deliveryText = result?.deduplicated ? 'Cette commande est déjà en attente : aucun doublon n’a été créé.' : result?.push_sent ? 'Notification de commande envoyée au téléphone.' : 'Commande enregistrée ; la réception dépend de la prochaine connexion du téléphone.';
        addActivity(action === 'lock' ? 'Verrouillage demandé' : action === 'sound' ? 'Alarme demandée' : action === 'stop-sound' ? 'Arrêt de l’alarme demandé' : action === 'photo' ? 'Selfie frontal demandé par le propriétaire' : 'Position demandée', action === 'photo' ? 'Capture automatique si le connecteur est actif, si la caméra est autorisée et si Android l’accepte. L’indicateur de confidentialité Android reste visible.' : deliveryText, action === 'lock' ? '▣' : action === 'sound' || action === 'stop-sound' ? '♫' : action === 'photo' ? '▧' : '⌖');
        showToast(action === 'photo' ? 'Demande de selfie envoyée. En attente du téléphone…' : deliveryText);
      }
      await refreshDevices();
    } catch (error) {
      showToast(error.message || 'La commande n’a pas pu être envoyée.');
    } finally {
      pendingRemoteActions.delete(actionKey);
    }
  }
  async function refreshActivity() {
    if (!window.ANTIVOL_CLOUD?.isConfigured) return;
    try {
      const result = await window.ANTIVOL_CLOUD.listActivity();
      const labels = {LOCK_NOW:'Verrouillage du téléphone',REQUEST_LOCATION:'Demande de localisation',PLAY_ALARM:'Alarme déclenchée',STOP_ALARM:'Arrêt de l’alarme',START_LOST_MODE:'Mode perte activé',REQUEST_PHOTO:'Demande de photo'};
      serverActivity = (result.activity || []).map(item => ({
        title: labels[item.command_type] || 'Commande téléphone',
        detail: item.status === 'completed' ? (item.result_message || 'Commande exécutée') : item.status === 'failed' ? (item.result_message || 'Échec de la commande') : item.status === 'delivered' ? 'Commande reçue par le téléphone — résultat en attente' : item.status === 'pending' ? 'Commande envoyée — réception non confirmée' : item.status,
        icon: item.status === 'completed' ? '✓' : item.status === 'failed' ? '!' : '⌁',
        time: new Date(item.completed_at || item.created_at).toLocaleString('fr-FR')
      }));
      renderActivity();
    } catch (e) { console.warn('Historique serveur indisponible:', e); }
  }
  async function saveTrackingSettings() {
    const feedback = document.getElementById('settings-feedback');
    const device = linkedDevices.find(item => item.id === selectedDeviceId) || linkedDevices[0];
    if (!device) { if (feedback) feedback.textContent = 'Associez d’abord un téléphone.'; return; }
    const minutes = Number(document.getElementById('location-interval')?.value || 10);
    try { await window.ANTIVOL_CLOUD.updateSettings(device.id, minutes); if (feedback) feedback.textContent = 'Préférences enregistrées. Le téléphone les recevra lors de sa prochaine synchronisation.'; showToast('Fréquence de suivi enregistrée.'); }
    catch (e) { if (feedback) feedback.textContent = e.message || 'Enregistrement impossible.'; }
  }
  async function refreshLocationHistory() {
    const target = document.getElementById('location-history'); if (!target) return;
    try {
      const activeDevice = linkedDevices.find(item => item.id === selectedDeviceId) || linkedDevices[0];
      if (!activeDevice) { target.textContent = 'Associez un téléphone pour consulter son historique.'; return; }
      const data = await window.ANTIVOL_CLOUD.listLocations(activeDevice.id);
      locationRows = data.locations || [];
      target.innerHTML = locationRows.length ? locationRows.map((x, i) => `<div class="activity-item location-history-item"><span class="activity-icon">⌖</span><div><strong>${escapeHtml(x.enrichment?.address_text || 'Lieu à identifier')}</strong><small>Précision : ${x.accuracy_m == null ? 'inconnue' : `± ${Math.round(x.accuracy_m)} m`} · Source : ${escapeHtml(String(x.provider || 'unknown').toUpperCase())}</small><small>Relevé : ${escapeHtml(locationDate(x.captured_at))} · Reçu : ${escapeHtml(locationDate(x.received_at))}</small><button class="text-link" data-action="show-location-details" data-location-index="${i}">Voir le lieu et les repères proches →</button></div></div>`).join('') : '<div class="empty-activity">Aucune position enregistrée.</div>';
      if (locationRows.length && !selectedLocationRow) showLocationDetails(locationRows[0]);
    } catch (e) { target.textContent = e.message || 'Historique indisponible.'; }
  }
  async function refreshPhotoGallery() {
    const target = document.getElementById('photo-gallery'); if (!target) return;
    try {
      const device = linkedDevices.find(item => item.id === selectedDeviceId) || linkedDevices[0];
      if (!device) { target.innerHTML = '<div class="empty-activity">Associez un téléphone pour utiliser la galerie.</div>'; return; }
      target.innerHTML = '<div class="empty-activity">Chargement de la galerie privée…</div>';
      const result = await window.ANTIVOL_CLOUD.listPhotos(device.id);
      const photos = result.photos || [];
      target.innerHTML = photos.length ? `<div class="photo-grid">${photos.map(photo => `<figure class="photo-item"><a href="${escapeHtml(photo.signed_url)}" target="_blank" rel="noopener"><img src="${escapeHtml(photo.signed_url)}" alt="Photo sécurisée du téléphone" loading="lazy"></a><figcaption><time>${new Date(photo.captured_at).toLocaleString('fr-FR')}</time><button class="text-link photo-delete" data-action="delete-photo" data-photo-id="${escapeHtml(photo.id)}">Supprimer</button></figcaption></figure>`).join('')}</div>` : '<div class="empty-activity">Aucune photo dans la galerie privée.</div>';
    } catch (error) { target.textContent = error.message || 'Galerie privée indisponible.'; }
  }
  async function deleteSecurePhoto(photoId) {
    const device = linkedDevices.find(item => item.id === selectedDeviceId) || linkedDevices[0];
    if (!device || !photoId || !window.confirm('Supprimer définitivement cette photo de la galerie privée ?')) return;
    try { await window.ANTIVOL_CLOUD.deletePhoto(device.id, photoId); showToast('Photo supprimée.'); await refreshPhotoGallery(); }
    catch (error) { showToast(error.message || 'Suppression impossible.'); }
  }
  function applyTheme(theme) {
    const chosen = theme === 'light' ? 'light' : 'dark';
    document.body.dataset.theme = chosen;
    document.querySelectorAll('.theme-toggle').forEach(button => {
      button.textContent = chosen === 'dark' ? '☼' : '☾';
      button.setAttribute('aria-label', chosen === 'dark' ? 'Activer le thème clair' : 'Activer le thème sombre');
      button.title = chosen === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre';
    });
    try { localStorage.setItem('antivol-theme', chosen); } catch (_) {}
  }
  function toggleTheme() { applyTheme(document.body.dataset.theme === 'light' ? 'dark' : 'light'); }
  let savedTheme = 'dark';
  try { savedTheme = localStorage.getItem('antivol-theme') || 'dark'; } catch (_) {}
  applyTheme(savedTheme);

  document.addEventListener('change', (event) => {
    if (event.target?.id === 'active-device-select') {
      selectedDeviceId = event.target.value;
      selectedLocationRow = null;
      refreshDevices();
      refreshLocationHistory();
      refreshPhotoGallery();
    }
  });

  document.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    const tabEl = event.target.closest('[data-tab]');
    if (tabEl && !actionEl) {
      switchTab(tabEl.dataset.tab);
      if (!app.classList.contains('hidden')) window.scrollTo({top:0, behavior:'smooth'});
    }
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    const actions = {
      demo: openDemo,
      'toggle-theme': toggleTheme,
      'toggle-dashboard-menu': () => document.querySelector('.sidebar')?.classList.toggle('menu-open'),
      account: () => switchTab('account'),
      home: openHome,
      signout: async () => { await window.ANTIVOL_CLOUD?.signOut(); updateAccountDisplay(null); openHome(); showToast('Vous êtes déconnecté.'); },
      login: () => showModal('login'),
      notify: () => showModal('notify'),
      'add-device': openPairing,
      'signin': () => { showModal('login'); setAuthMode('signin'); },
      'signup': () => { showModal('signup'); setAuthMode('signup'); },
      'google-auth': handleGoogleAuth,
      'generate-pairing': generatePairingCode,
      'copy-pairing': () => { if (window.antivolPairingCode) { navigator.clipboard?.writeText(window.antivolPairingCode); showToast('Code copié.'); } else { showToast('Générez d’abord un code.'); } },
      lock: () => runDemoAction('lock'),
      sound: () => runDemoAction('sound'),
      photo: () => runDemoAction('photo'),
      'stop-sound': () => runDemoAction('stop-sound'),
      locate: () => runDemoAction('locate'),
      report: () => runDemoAction('report'),
      help: () => showModal('help'),
      notifications: () => showModal('notifications'),
      'close-modal': closeModal,
      'dismiss-warning': () => actionEl.closest('.demo-warning').remove(),
      'clear-activity': () => { activity.splice(0); renderActivity(); showToast('Historique effacé.'); },
      'save-settings': saveTrackingSettings,
      'refresh-history': refreshLocationHistory,
      'show-location-details': () => { switchTab('overview'); showLocationDetails(Number(actionEl.dataset.locationIndex)); },
      'build-route': () => buildRouteToNearbyPlace(Number(actionEl.dataset.placeIndex)),
      'refresh-photos': refreshPhotoGallery,
      'delete-photo': () => deleteSecurePhoto(actionEl.dataset.photoId),
      'unlink-device': () => unlinkDevice(actionEl.dataset.deviceId)
    };
    if (actions[action]) actions[action]();
  });
  const menuToggle = document.querySelector('.menu-toggle');
  menuToggle.addEventListener('click', () => {
    const nav = document.querySelector('.main-nav');
    const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('open', !expanded);
  });
  document.querySelectorAll('.main-nav a').forEach(link => link.addEventListener('click', () => {
    document.querySelector('.main-nav').classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }));
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  if (window.ANTIVOL_CLOUD?.isConfigured) {
    window.ANTIVOL_CLOUD.onAuthStateChange((event, session) => {
      if (session?.user) updateAccountDisplay(session.user); else updateAccountDisplay(null);
      if (event === 'SIGNED_OUT') openHome();
      if (event === 'SIGNED_IN' && session?.user) {
        const provider = 'google';
        window.ANTIVOL_CLOUD.saveProfile({
          fullName: session.user.user_metadata?.full_name || session.user.user_metadata?.name || '',
          authProvider: provider
        }).catch(error => console.warn('Profil non synchronisé:', error));
        setTimeout(() => openDemo(), 0);
      }
    });
    window.ANTIVOL_CLOUD.getSession().then(async session => {
      if (session?.user) {
        updateAccountDisplay(session.user);
        const provider = 'google';
        await window.ANTIVOL_CLOUD.saveProfile({
          fullName: session.user.user_metadata?.full_name || session.user.user_metadata?.name || '',
          authProvider: provider
        }).catch(error => console.warn('Profil non synchronisé:', error));
        // Une session valide suffit : ne pas dépendre des paramètres de retour OAuth,
        // qui peuvent être retirés après l'échange PKCE.
        if (app.classList.contains('hidden')) await openDemo();
      }
    }).catch(() => {});
  }
  setInterval(() => { if (!app.classList.contains('hidden')) { refreshDevices(); refreshActivity(); } }, 15000);
  setInterval(() => { if (!app.classList.contains('hidden')) { refreshLocationHistory(); refreshPhotoGallery(); } }, 60000);
  if (location.hash === '#demo' && !window.ANTIVOL_CLOUD?.isConfigured) openDemo();
})();
