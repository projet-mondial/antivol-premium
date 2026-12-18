/* Client navigateur ANTIVOL PREMIUM.
   Clé publique uniquement ; les opérations privilégiées restent côté Edge Function. */
(() => {
  const config = window.ANTIVOL_CONFIG || {};
  const configured = Boolean(config.supabaseUrl && config.publishableKey && !config.supabaseUrl.includes('VOTRE_PROJET'));
  let client = null;

  if (configured && window.supabase?.createClient) {
    client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce'
      }
    });
  }

  async function invoke(action, payload = {}) {
    if (!client) throw new Error('Le backend ANTIVOL PREMIUM n’est pas configuré.');
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session) throw new Error('Connectez-vous à votre compte avant cette action.');
    const response = await fetch(`${config.supabaseUrl}/functions/v1/antivol-api`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': config.publishableKey,
        'Authorization': `Bearer ${session.access_token}`
      },
      body: JSON.stringify({ action, ...payload })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Erreur serveur (${response.status})`);
    return result;
  }

  async function saveProfile({ fullName, authProvider = 'google' } = {}) {
    if (!client) throw new Error('Backend non configuré.');
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError) throw userError;
    if (!user) throw new Error('Session utilisateur introuvable.');
    const name = (fullName || user.user_metadata?.full_name || user.user_metadata?.name || '').trim();
    if (!name) return { skipped: true };
    const profile = {
      user_id: user.id,
      full_name: name.slice(0, 100),
      email: user.email || null,
      auth_provider: 'google',
      updated_at: new Date().toISOString()
    };
    const { error } = await client.from('antivol_profiles').upsert(profile, { onConflict: 'user_id' });
    if (error) throw error;
    return { profile };
  }

  let lastCommandResult = null;
  window.ANTIVOL_CLOUD = {
    get lastCommandResult() { return lastCommandResult; },
    get isConfigured() { return Boolean(client); },
    signInGoogle: async () => {
      if (!client) throw new Error('Backend non configuré.');
      const redirectUrl = new URL('./', window.location.href);
      redirectUrl.searchParams.set('auth', 'google');
      redirectUrl.hash = '';
      return client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl.toString(),
          queryParams: { prompt: 'select_account' }
        }
      });
    },
    saveProfile,
    getUser: async () => {
      if (!client) throw new Error('Backend non configuré.');
      const { data, error } = await client.auth.getUser();
      if (error) throw error;
      return data.user;
    },
    onAuthStateChange: (callback) => client?.auth.onAuthStateChange(callback),
    signOut: async () => client?.auth.signOut(),
    getSession: async () => {
      if (!client) throw new Error('Backend non configuré.');
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      return data.session;
    },
    createPairingCode: () => invoke('create_pairing_code'),
    listDevices: () => invoke('list_devices'),
    unlinkDevice: (device_id) => invoke('unlink_device', { device_id }),
    sendCommand: async (device_id, command_type) => { lastCommandResult = await invoke('create_command', { device_id, command_type }); return lastCommandResult; },
    reportLost: (device_id, incident_type = 'lost') => invoke('report_lost', { device_id, incident_type }),
    updateSettings: (device_id, location_interval_minutes) => invoke('update_settings', { device_id, location_interval_minutes }),
    listLocations: (device_id) => invoke('list_locations', { device_id }),
    saveLocationEnrichment: (payload) => invoke('save_location_enrichment', payload),
    listPhotos: (device_id) => invoke('list_photos', { device_id }),
    deletePhoto: (device_id, photo_id) => invoke('delete_photo', { device_id, photo_id }),
    listActivity: () => invoke('list_activity')
  };
})();
