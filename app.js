const API = window.LAUVIAH_API || 'https://script.google.com/macros/s/AKfycbzhjg9gk9Xpl07eZpHFBXVH1YwkgNCmwOY5zcteSus_h9WgcB_q5_uTGoSaARpNaG8/exec';
const MODES = ['Espèces','MTN MoMo','Moov Money','Carte','Plateforme (Booking/Airbnb)','Virement'];
const CANAUX = ['WhatsApp','Téléphone','Sur place','Booking','Airbnb','Google','Facebook / Instagram / TikTok','Autre'];
const PIECES = ['Carte d\'identité','Passeport','Permis de conduire','Carte consulaire','Autre'];
const POSTES = {admin:'Administrateur',proprietaire:'Propriétaire',gerant:'Gérant',receptionniste:'Réceptionniste',menage:'Ménage'};
const CONTROLES = ['Clés / carte rendues','Logement en bon état','Équipements complets (télécommandes, ustensiles…)','Rien d\'oublié par le client'];
const PAGES = {
  bord:{t:'Tableau de bord',c:'Bord',i:'ti-chart-donut',v:p=>vBord(p)}, accueil:{t:'Accueil',c:'Accueil',i:'ti-home',v:p=>vAccueil(p)},
  planning:{t:'Planning',c:'Planning',i:'ti-calendar',v:p=>vPlanning(p)}, reservations:{t:'Réservations',c:'Résas',i:'ti-bed',v:p=>vReservations(p)},
  recus:{t:'Reçus',c:'Reçus',i:'ti-receipt',v:p=>vEncaissements(p)}, caisse:{t:'Caisse',c:'Caisse',i:'ti-cash',v:p=>vCaisse(p)},
  depenses:{t:'Dépenses',c:'Dépenses',i:'ti-wallet',v:p=>vDepenses(p)}, menage:{t:'Ménage',c:'Ménage',i:'ti-sparkles',v:p=>vMenage(p)},
  pannes:{t:'Pannes',c:'Pannes',i:'ti-tool',v:p=>vPannes(p)}, photos:{t:'Photos',c:'Photos',i:'ti-photo',v:p=>vPhotos(p)}, comptes:{t:'Équipe',c:'Équipe',i:'ti-users',v:p=>vComptes(p)}
};
const ORDRE = {
  admin:['accueil','bord','planning','reservations','recus','caisse','depenses','menage','pannes','photos','comptes'],
  proprietaire:['bord','accueil','planning','reservations','recus','caisse','depenses','pannes','photos','comptes'],
  gerant:['accueil','planning','reservations','recus','caisse','depenses','menage','pannes','photos'],
  receptionniste:['accueil','planning','reservations','recus','caisse','depenses','menage','pannes','photos'],
  menage:['menage','pannes','photos']
};
const ETAT = {jeton:null, D:null, page:null, planDebut:null, mdpConnexion:'', periode:'mois', depJours:30, frais:false, cache:{}, bord:{}, sync:'ok', diapo:null, install:null, vu:0};

const $ = s => document.querySelector(s);
const esc = v => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => Number(String(v === undefined || v === null ? '' : v).replace(/\s/g,'')) || 0;
const nbFr = n => Math.round(num(n)).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g,' ');
const fcfa = n => nbFr(n) + ' FCFA';
const dateFr = d => { if (!d) return ''; const p = String(d).slice(0,10).split('-'); return p[2]+'/'+p[1]+'/'+p[0]; };
const plusJours = (d,n) => new Date(Date.parse(d+'T00:00:00Z') + n*86400000).toISOString().slice(0,10);
const ecartJours = (a,b) => Math.round((Date.parse(b+'T00:00:00Z') - Date.parse(a+'T00:00:00Z'))/86400000);
const peut = d => !!(ETAT.D && ETAT.D.droits.indexOf(d) >= 0);
const options = (liste, choisi) => liste.map(x => `<option${x===choisi?' selected':''}>${esc(x)}</option>`).join('');
const initiales = n => String(n||'?').split(/\s+/).filter(x => /[A-Za-zÀ-ÿ]/.test(x.charAt(0))).slice(0,2).map(x => x[0].toUpperCase()).join('');
const prenom = n => String(n||'').split(/[\s(]/)[0];
function stocker(k,v){ try{ v === null ? localStorage.removeItem(k) : localStorage.setItem(k,v); }catch(e){} }
function lireStock(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function message(sel, txt, type){ const el = $(sel); if (el) el.innerHTML = `<div class="msg ${type}">${esc(txt)}</div>`; }
function badge(s){ const c = {'Réservée':'or','En séjour':'bleu','Terminée':'','Annulée':'rouge','Annulé':'rouge','Valide':'vert','À contrôler':'or','Validée':'vert','Contestée':'rouge','Enregistrée':'','À confirmer':'or','Confirmée':'vert','Ouverte':'rouge','Réglée':'vert','Bloquante':'rouge','Normale':'or','Enregistré':''}[s] || ''; return `<span class="badge ${c}">${esc(s)}</span>`; }
function dateLongue(d){ try { return new Date(d+'T12:00:00Z').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}); } catch(e){ return dateFr(d); } }
function salut(){ const h = new Date().getHours(); return h < 18 ? 'Bonjour' : 'Bonsoir'; }

/* ───── Thème ───── */
function appliquerTheme(t){ document.documentElement.setAttribute('data-theme', t); const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = t === 'clair' ? '#f3f1ec' : '#0e0e0f'; stocker('lauviah_theme', t); document.querySelectorAll('[data-act="theme"]').forEach(b => b.classList.toggle('on', b.dataset.id === t)); }
function choixTheme(){ const t = document.documentElement.getAttribute('data-theme'); return `<div class="pilules" role="group" aria-label="Thème"><button data-act="theme" data-id="noir" class="${t==='noir'?'on':''}">Noir</button><button data-act="theme" data-id="clair" class="${t==='clair'?'on':''}">Clair</button></div>`; }

/* ───── Échanges avec le serveur (un seul aller-retour par action) ───── */
let ENCOURS = 0;
async function appel(fn, ...args){
  let rep;
  const actif = document.activeElement, bouton = actif && actif.tagName === 'BUTTON' && !actif.disabled ? actif : null;
  if (bouton){ bouton.disabled = true; bouton.classList.add('charge'); }
  ENCOURS++; document.body.classList.add('occupe');
  try {
    const r = await fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({f: fn, a: args})});
    rep = await r.json();
  } catch(e){
    throw new Error(navigator.onLine === false ? 'Pas de connexion internet. Réessayez quand le réseau revient.' : 'Le serveur ne répond pas. Réessayez dans un instant.');
  } finally {
    if (bouton){ bouton.disabled = false; bouton.classList.remove('charge'); }
    if (--ENCOURS <= 0){ ENCOURS = 0; document.body.classList.remove('occupe'); }
  }
  if (rep.D){ ETAT.D = rep.D; ETAT.frais = true; garderDonnees(); }
  if (rep.ok) return rep.r;
  const m = String(rep.e || 'Erreur inconnue.').replace(/^Error:\s*/,'');
  if (m.indexOf('SESSION') >= 0){ finSession('Votre connexion a expiré. Reconnectez-vous.'); throw new Error('Connexion expirée.'); }
  if (m.indexOf('CHANGER_MDP') >= 0){ vueMotDePasse(true); throw new Error('Changez d\'abord votre mot de passe.'); }
  throw new Error(m);
}
function garderDonnees(){ try { localStorage.setItem('lauviah_D', JSON.stringify(ETAT.D)); } catch(e){} }
function lireDonnees(){ try { return JSON.parse(localStorage.getItem('lauviah_D') || 'null'); } catch(e){ return null; } }
function synchro(etat){ ETAT.sync = etat; document.querySelectorAll('.sync').forEach(s => { s.className = 'sync ' + (etat === 'encours' ? 'encours' : etat === 'horsligne' ? 'horsligne' : ''); s.title = etat === 'horsligne' ? 'Hors ligne : données du dernier chargement' : ''; }); }
function appareil(){
  const ua = navigator.userAgent;
  const sys = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone/iPad' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'Mac' : 'Autre';
  const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur';
  return sys + ' · ' + nav + (estInstallee() ? ' · application' : '');
}
/* ───── Diaporama (écran de connexion et accueil) ───── */
const PHOTOS = [
  {f:'facade',t:'Façade principale',c:'Résidence'},{f:'cs_gris_salon',t:'Chambre-salon gris — salon',c:'Chambre-salon'},
  {f:'st_ocre_lit',t:'Studio ocre — chambre',c:'Studio'},{f:'cs_bleu_salon',t:'Chambre-salon bleu — salon',c:'Chambre-salon'},
  {f:'st_bordeaux',t:'Studio bordeaux',c:'Studio'},{f:'cs_chambre',t:'Chambre-salon — chambre',c:'Chambre-salon'},
  {f:'cs_gris_repas',t:'Chambre-salon gris — coin repas',c:'Chambre-salon'},{f:'st_ocre_tv',t:'Studio ocre — espace télé',c:'Studio'},
  {f:'cs_bleu_tv',t:'Chambre-salon bleu — espace télé',c:'Chambre-salon'},{f:'st_sdb',t:'Studio — salle de bain',c:'Studio'},
  {f:'cs_sdb',t:'Chambre-salon — salle de bain',c:'Chambre-salon'},{f:'entree',t:'Entrée de la résidence',c:'Résidence'},{f:'rdc',t:'Rez-de-chaussée',c:'Résidence'}
];
const SUITE_DIAPO = ['facade','cs_gris_salon','st_ocre_lit','cs_bleu_salon','st_bordeaux','cs_chambre','entree','st_ocre_tv','cs_bleu_tv'];
const photoUrl = (f, petite) => 'photos/' + f + (petite ? '_p' : '') + '.webp';
function diapo(){
  return `<div class="diapo" data-diapo>${SUITE_DIAPO.map((f, i) => `<img alt="" ${i === 0 ? `src="${photoUrl(f)}" class="on"` : `data-src="${photoUrl(f)}"`} data-t="${esc((PHOTOS.find(p => p.f === f) || {}).t)}">`).join('')}</div><div class="legende" data-legende>${esc(PHOTOS[0].t)}</div>`;
}
function lancerDiapo(){
  clearInterval(ETAT.diapo);
  const d = document.querySelector('[data-diapo]'); if (!d) return;
  const imgs = [...d.querySelectorAll('img')], leg = document.querySelector('[data-legende]');
  setTimeout(() => imgs.forEach(i => { if (i.dataset.src){ i.src = i.dataset.src; i.removeAttribute('data-src'); } }), 1500);
  let k = 0;
  ETAT.diapo = setInterval(() => {
    if (!d.isConnected){ clearInterval(ETAT.diapo); return; }
    if (document.hidden) return;
    let n = (k + 1) % imgs.length; if (!imgs[n].complete || !imgs[n].naturalWidth) return;
    imgs[k].classList.remove('on'); imgs[n].classList.add('on'); k = n;
    if (leg) leg.textContent = imgs[n].dataset.t;
  }, 4500);
}

/* ───── Connexion ───── */
function finSession(msg){ ETAT.jeton = null; ETAT.D = null; ETAT.page = null; ETAT.cache = {}; stocker('lauviah_jeton', null); stocker('lauviah_D', null); fermer(); vueConnexion(msg); }

function vueConnexion(msg){
  $('#app').innerHTML = `<div class="ecran-co">${diapo()}<div class="voile"></div><div class="verre">
    <div style="text-align:center;margin-bottom:22px"><div class="marque grand">LAUVIAH<small>RÉSIDENCE</small></div><div class="slogan">CONFORT • MODERNITÉ • SÉRÉNITÉ</div></div>
    <h2 style="margin:0">Connexion</h2><div class="discret">Espace de gestion de la résidence</div><div id="m"></div>
    <label for="lg">Identifiant</label><input id="lg" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(lireStock('lauviah_login') || '')}">
    <label for="mp">Code (4 chiffres)</label><div class="champ-oeil"><input id="mp" class="code4" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="current-password"><button type="button" class="oeil" data-act="oeil" data-id="mp" aria-label="Afficher le code"><i class="ti ti-eye"></i></button></div>
    <button class="btn or large" id="bc">Se connecter</button>
    <div style="text-align:center;margin-top:16px">${choixTheme()}</div>
    <div style="text-align:center;margin-top:8px">${estInstallee() ? '' : '<button class="lien-discret" data-act="installer">Installer l\'application</button> · '}<a class="lien-discret" href="notice.html" target="_blank" rel="noopener">Notice d'utilisation</a></div></div></div>`;
  lancerDiapo();
  if (msg) message('#m', msg, 'err');
  if ($('#lg').value) $('#mp').focus();
  const go = async () => {
    const b = $('#bc'); b.disabled = true; b.textContent = 'Connexion…';
    try {
      const r = await appel('connexion', $('#lg').value, $('#mp').value, appareil());
      ETAT.jeton = r.jeton; stocker('lauviah_jeton', r.jeton); stocker('lauviah_login', $('#lg').value.trim().toLowerCase());
      if (r.doitChanger){ ETAT.mdpConnexion = $('#mp').value; vueMotDePasse(true); } else demarrer(true);
    } catch(e){ message('#m', e.message, 'err'); b.disabled = false; b.textContent = 'Se connecter'; }
  };
  $('#bc').onclick = go;
  $('#mp').onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#mp').oninput = () => { $('#mp').value = $('#mp').value.replace(/\D/g, '').slice(0, 4); if ($('#mp').value.length === 4 && $('#lg').value.trim() && !$('#bc').disabled) go(); };
}

/* Codes à 4 chiffres : mêmes règles que le serveur, pour répondre tout de suite. */
function codeFaible(c){
  if (!/^\d{4}$/.test(c)) return 'Le code doit avoir exactement 4 chiffres.';
  if (/^(\d)\1{3}$/.test(c) || '0123456789'.includes(c) || '9876543210'.includes(c) || /^(\d\d)\1$/.test(c) || /^(19|20)\d\d$/.test(c)) return 'Code trop simple : évitez 0000, 1111, 1234, 1212 ou une année.';
  return '';
}
function vueMotDePasse(force){
  const champ = (id, label) => `<label for="${id}">${label}</label><input id="${id}" class="code4" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="${id === 'p0' ? 'current-password' : 'new-password'}">`;
  modal(`<h2>${force ? 'Choisissez votre code' : 'Changer mon code'}</h2>
    ${force ? '<p class="discret">Première connexion : remplacez le code provisoire par un code à 4 chiffres que vous seul connaissez.</p>' : ''}<div id="m"></div>
    ${force && ETAT.mdpConnexion ? '' : champ('p0', 'Code actuel')}
    ${champ('p1', 'Nouveau code (4 chiffres)')}<div class="discret" style="margin-top:4px">Pas de code trop simple (0000, 1111, 1234, 1212, une année…). Ne le donnez à personne.</div>
    ${champ('p2', 'Confirmer le nouveau code')}
    <div class="ligne droite" style="margin-top:16px">${force ? '' : '<button class="btn fantome" data-act="fermer">Annuler</button>'}<button class="btn or" id="pok">Valider</button></div>`, !force);
  document.querySelectorAll('#modal .code4').forEach(i => { i.oninput = () => { i.value = i.value.replace(/\D/g, '').slice(0, 4); }; });
  $('#pok').onclick = async () => {
    const ancien = $('#p0') ? $('#p0').value : ETAT.mdpConnexion, n = $('#p1').value;
    const faible = codeFaible(n); if (faible) return message('#m', faible, 'err');
    if (n !== $('#p2').value) return message('#m', 'Les deux codes ne sont pas identiques.', 'err');
    try { await appel('changerMotDePasse', ETAT.jeton, ancien, n); ETAT.mdpConnexion = ''; fermer(); if (force) demarrer(true); else succes('Code changé. Vos autres appareils sont déconnectés.'); }
    catch(e){ message('#m', e.message, 'err'); }
  };
}

function vueBienvenue(){
  clearInterval(ETAT.diapo);
  $('#app').innerHTML = `<div class="ecran-co"><div class="diapo"><img alt="" class="on" src="${photoUrl('facade')}"></div><div class="voile"></div><div class="verre" style="text-align:center;padding:40px 28px">
    <div class="rond"><svg viewBox="0 0 52 52" width="46" height="46" aria-hidden="true"><path class="coche" d="M14 27 l8 8 l16 -18" fill="none" stroke="var(--sur-or)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <h2 style="margin:22px 0 4px">Bienvenue</h2><div class="discret">Préparation de votre espace…</div></div></div>`;
}

/* ───── Démarrage : l'écran s'affiche tout de suite avec les dernières données, puis se met à jour ───── */
async function demarrer(accueil){
  if (accueil && ETAT.frais && ETAT.D && ETAT.D.utilisateur){ ETAT.frais = false; ETAT.vu = Date.now(); vueBienvenue(); setTimeout(lancer, 450); return; }
  const cache = accueil ? null : lireDonnees();
  if (cache && cache.utilisateur){ ETAT.D = cache; lancer(); }
  else if (accueil) vueBienvenue();
  else $('#app').innerHTML = `<div class="ecran-co"><div class="splash"><div class="marque grand">LAUVIAH<small>RÉSIDENCE</small></div><div class="discret" style="margin-top:14px">Chargement…</div></div></div>`;
  const t0 = Date.now();
  synchro('encours');
  try { ETAT.D = await appel('chargerDonnees', ETAT.jeton); ETAT.frais = false; ETAT.vu = Date.now(); garderDonnees(); }
  catch(e){
    if (cache && cache.utilisateur){ synchro('horsligne'); return; }
    if (ETAT.jeton && !$('#modal')) vueConnexion(e.message); return;
  }
  synchro('ok');
  if (cache && cache.utilisateur){ if (!$('#modal')) afficher(true); else cadreAvatar(); return; }
  setTimeout(lancer, accueil ? Math.max(0, 450 - (Date.now() - t0)) : 0);
}
function lancer(){
  if (!ETAT.planDebut || ETAT.planDebut < plusJours(ETAT.D.aujourdhui, -60)) ETAT.planDebut = ETAT.D.aujourdhui;
  cadre(); afficher();
  // L'équipe est préparée en arrière-plan : l'écran s'ouvrira tout de suite.
  if (peut('comptes') && !ETAT.cache.comptes) setTimeout(() => appel('listerComptes', ETAT.jeton).then(L => { ETAT.cache.comptes = L; }).catch(() => {}), 1200);
}

async function rafraichir(){
  if (ETAT.frais){ ETAT.frais = false; afficher(true); return; }
  synchro('encours');
  try { ETAT.D = await appel('chargerDonnees', ETAT.jeton); ETAT.vu = Date.now(); garderDonnees(); synchro('ok'); afficher(true); }
  catch(e){ synchro('horsligne'); throw e; }
}

// Quand on revient sur l'application, elle se remet à jour toute seule.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !ETAT.jeton || !ETAT.D || $('#modal')) return;
  if (Date.now() - (ETAT.vu || 0) > 45000) rafraichir().catch(() => {});
});

function pagesRole(){ return ORDRE[ETAT.D.utilisateur.role] || ['accueil']; }

function avatar(u, cls){
  u = u || {};
  return u.photo ? `<img class="avatar ${cls || ''}" src="${esc(u.photo)}" alt="">` : `<div class="avatar ${cls || ''}">${esc(initiales(u.nom))}</div>`;
}
function cadreAvatar(){
  const u = ETAT.D && ETAT.D.utilisateur; if (!u) return;
  document.querySelectorAll('[data-avatar-moi]').forEach(el => { el.innerHTML = avatar(u); });
}
function cadre(){
  const u = ETAT.D.utilisateur, pages = pagesRole();
  if (!ETAT.page || pages.indexOf(ETAT.page) < 0) ETAT.page = pages[0];
  const mob = pages.length > 5 ? pages.slice(0,4).concat(['plus']) : pages;
  $('#app').innerHTML = `<div class="app">
    <aside class="side"><div class="marque" style="padding:0 8px">LAUVIAH<span class="sync"></span><small>RÉSIDENCE · GESTION</small></div>
      <nav class="side-nav">${pages.map(p => `<button class="lien" data-act="aller" data-id="${p}"><i class="ti ${PAGES[p].i}" aria-hidden="true"></i>${PAGES[p].t}</button>`).join('')}</nav>
      <div class="side-bas">${estInstallee() ? '' : '<button class="btn petit" data-act="installer"><i class="ti ti-download"></i>Installer l\'application</button>'}${choixTheme()}
      <button class="moi lien" data-act="moi" style="padding:6px"><span data-avatar-moi>${avatar(u)}</span><span style="text-align:left"><span style="display:block;color:var(--texte)">${esc(u.nom)}</span><span class="discret">${esc(POSTES[u.role] || u.role)}</span></span></button>
      <div class="ligne"><button class="btn fantome petit" data-act="mdp">Mot de passe</button><button class="btn fantome petit" data-act="deco">Déconnexion</button></div></div></aside>
    <div class="corps"><div class="barre-haut"><div class="marque">LAUVIAH<span class="sync"></span><small>RÉSIDENCE</small></div><button class="avatar" data-act="moi" aria-label="Mon compte" style="padding:0;overflow:hidden" data-avatar-moi>${avatar(u)}</button></div>
      <main id="main" class="contenu"></main></div>
    <nav class="basnav">${mob.map(p => p === 'plus' ? '<button data-act="plus" data-id="plus"><i class="ti ti-dots" aria-hidden="true"></i>Plus</button>' : `<button data-act="aller" data-id="${p}"><i class="ti ${PAGES[p].i}" aria-hidden="true"></i>${PAGES[p].c}</button>`).join('')}</nav></div>`;
  synchro(ETAT.sync);
}

function afficher(garderPosition){
  if (!ETAT.D || !$('#main')) return;
  const pages = pagesRole(), mob = pages.length > 5 ? pages.slice(0,4) : pages;
  document.querySelectorAll('[data-act="aller"]').forEach(b => b.classList.toggle('actif', b.dataset.id === ETAT.page));
  const plus = document.querySelector('.basnav [data-act="plus"]'); if (plus) plus.classList.toggle('actif', mob.indexOf(ETAT.page) < 0);
  clearInterval(ETAT.diapo);
  PAGES[ETAT.page].v($('#main'));
  compteurs();
  if (!garderPosition) window.scrollTo(0,0);
}

function entete(titre, sous, actions){ return `<div class="entete"><div><h1>${titre}</h1>${sous ? `<div class="discret">${sous}</div>` : ''}</div>${actions ? `<div class="ligne">${actions}</div>` : ''}</div>`; }
const TEINTES = {'ti-trending-up':'or','ti-receipt':'or','ti-cash':'or','ti-wallet':'bordeaux','ti-coins':'sauge','ti-moon':'bleu','ti-bed':'bleu','ti-login':'sauge','ti-logout':'bleu','ti-building-bank':'ocre','ti-shield':'ardoise','ti-building':'ardoise','ti-tool':'bordeaux'};
function kpi(lb, val, format, sous, icone, cls){ const f = format === 'fcfa' ? 'nb' : format; return `<div class="carte kpi t-${TEINTES[icone] || 'or'}"><div class="kpi-tete"><span>${lb}</span><span class="puce"><i class="ti ${icone}" aria-hidden="true"></i></span></div><div class="val ${cls||''}"><span data-compte="${num(val)}" data-format="${f}">${formater(val, f)}</span>${format === 'fcfa' ? '<small class="unite"> FCFA</small>' : ''}</div>${sous ? `<div class="discret">${sous}</div>` : ''}</div>`; }
function formater(v, f){ return f === 'fcfa' ? fcfa(v) : f === 'pct' ? Math.round(num(v)) + ' %' : nbFr(v); }
function compteurs(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('[data-compte]').forEach(el => {
    const fin = num(el.dataset.compte), f = el.dataset.format, t0 = performance.now();
    const pas = t => { const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3); el.textContent = formater(fin * e, f); if (k < 1) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  });
}

function succes(txt){ const m = $('#main'); if (!m) return; const d = document.createElement('div'); d.className = 'msg ok'; d.textContent = txt; m.prepend(d); setTimeout(() => d.remove(), 5000); }
function modal(html, fermable){
  fermer();
  const f = document.createElement('div'); f.className = 'modal-fond'; f.id = 'modal';
  f.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(f);
  if (fermable !== false) f.addEventListener('click', e => { if (e.target === f) fermer(); });
  return f;
}
function fermer(){ const f = $('#modal'); if (f) f.remove(); document.body.classList.remove('recu-ouvert'); }
function hautModal(){ const f = $('#modal'); if (f) f.scrollTop = 0; }
function alerte(txt){ modal(`<div class="msg err">${esc(txt)}</div><div class="ligne droite"><button class="btn" data-act="fermer">Fermer</button></div>`); }
function demander(titre, libelle, action, bouton){
  modal(`<h2>${esc(titre)}</h2><div id="m"></div><label for="dq">${esc(libelle)}</label><input id="dq">
    <div class="ligne droite" style="margin-top:14px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn ${bouton ? 'or' : 'rouge'}" id="dok">${esc(bouton || 'Confirmer')}</button></div>`);
  $('#dok').onclick = async () => {
    $('#dok').disabled = true;
    try { await action($('#dq').value); fermer(); await rafraichir(); succes('Enregistré.'); }
    catch(e){ message('#m', e.message, 'err'); $('#dok').disabled = false; }
  };
}
async function executer(promesse, texte){ try { await promesse; fermer(); await rafraichir(); succes(texte || 'Enregistré.'); } catch(e){ if ($('#m')) { message('#m', e.message, 'err'); hautModal(); } else alerte(e.message); } }

/* ───── Un seul gestionnaire de clics ───── */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  e.preventDefault();
  const id = b.dataset.id;
  const A = {
    fermer, imprimer: () => window.print(),
    theme: () => appliquerTheme(id),
    oeil: () => { const i = document.getElementById(id); i.type = i.type === 'password' ? 'text' : 'password'; },
    aller: () => { ETAT.page = id; fermer(); afficher(); },
    plus: () => { const pages = pagesRole().slice(4); modal(`<h2>Plus</h2>${pages.map(p => `<button class="lien" data-act="aller" data-id="${p}"><i class="ti ${PAGES[p].i}" aria-hidden="true"></i>${PAGES[p].t}</button>`).join('')}`); },
    moi: vueMoi, photoMoi: () => choisirPhoto(''), retirerPhoto: () => envoyerPhoto('', '').catch(e => alerte(e.message)),
    installer: installerApp, voirPhoto: () => voirPhoto(id), partagerPhoto: () => partagerPhoto(id),
    mdp: () => vueMotDePasse(false),
    deco: () => { appel('deconnexion', ETAT.jeton).catch(() => {}); finSession(); },
    nouvelle: formReservation, detail: detailResa, encaisser: formEncaisser, arrivee: formArrivee, depart: formDepart, recu: voirRecu,
    annulerResa: () => demander('Annuler la réservation ' + id, 'Motif de l\'annulation', m => appel('annulerReservation', ETAT.jeton, id, m)),
    annulerRecu: () => demander('Annuler le reçu ' + id, 'Motif (visible par le propriétaire)', m => appel('annulerRecu', ETAT.jeton, id, m)),
    planPrec: () => { ETAT.planDebut = plusJours(ETAT.planDebut, -7); afficher(true); },
    planSuiv: () => { ETAT.planDebut = plusJours(ETAT.planDebut, 7); afficher(true); },
    planAuj: () => { ETAT.planDebut = ETAT.D.aujourdhui; afficher(true); },
    reset: resetMdp, nouveauCompte: formNouveauCompte, modifierCompte: () => formModifierCompte(id), supprimerCompte: () => supprimerCompte(id),
    photoCompte: () => choisirPhoto(id), ongletEquipe: () => { ETAT.ongletEquipe = id; afficher(true); },
    actualiser: () => executer(appel('actualiser', ETAT.jeton), 'Données relues depuis la feuille Google.'),
    cloture: formCloture, versement: () => formMouvement('Versement'), fond: () => formMouvement('Fond initial'),
    confirmerCaisse: () => executer(appel('confirmerCaisse', ETAT.jeton, id), 'Caisse confirmée.'),
    nouvelleDepense: formDepense, depense: detailDepense, depJours: () => { ETAT.depJours = Number(id); afficher(true); },
    valider: () => executer(appel('controlerDepense', ETAT.jeton, id, 'Validée', ''), 'Dépense validée.'),
    contester: () => demander('Contester la dépense ' + id, 'Pourquoi ?', m => appel('controlerDepense', ETAT.jeton, id, 'Contestée', m)),
    annulerDepense: () => demander('Annuler la dépense ' + id, 'Motif de l\'annulation', m => appel('annulerDepense', ETAT.jeton, id, m)),
    menageFait: () => formMenage(id, b.dataset.type),
    utilise: () => demander(id + ' trouvé utilisé', 'Ce que vous avez constaté (lit défait, serviettes utilisées…)', m => appel('signalerUtilise', ETAT.jeton, id, m), 'Signaler'),
    panne: () => formPanne(id), regler: formReglerPanne,
    periode: () => { ETAT.periode = id; afficher(true); }
  };
  if (A[b.dataset.act]) A[b.dataset.act](id);
});

/* ───── Accueil ───── */
function pannesBloquantes(code){ return ETAT.D.pannes.filter(p => p.statut === 'Ouverte' && p.urgence === 'Bloquante' && p.logement === code); }
function etatLogement(l){
  const D = ETAT.D;
  const sej = D.reservations.find(r => r.logement === l.code && r.statut === 'En séjour');
  if (sej) return {cls:'occupe', txt:'Occupé', r:sej};
  if (pannesBloquantes(l.code).length) return {cls:'panne', txt:'En panne'};
  if (l.etat_menage === 'À nettoyer') return {cls:'nettoyer', txt:'À nettoyer'};
  const att = D.reservations.find(r => r.logement === l.code && r.statut === 'Réservée' && r.arrivee <= D.aujourdhui);
  if (att) return {cls:'attendu', txt:'Arrivée attendue', r:att};
  return {cls:'libre', txt:'Libre'};
}

function vAccueil(m){
  const D = ETAT.D, auj = D.aujourdhui, fin = peut('voir_finances');
  const etats = D.logements.map(l => ({l, e: etatLogement(l)}));
  const arr = D.reservations.filter(r => r.statut === 'Réservée' && r.arrivee <= auj).sort((a,b) => a.arrivee < b.arrivee ? -1 : 1);
  const dep = D.reservations.filter(r => r.statut === 'En séjour' && r.depart <= auj);
  const encJour = D.encaissements.filter(e => e.date === auj && e.statut === 'Valide').reduce((s,e) => s + num(e.montant), 0);
  let h = `<div class="hero">${diapo()}<div class="voile"></div><div class="hero-texte"><div><div class="marque">LAUVIAH<small style="color:#d8d2c4">RÉSIDENCE · AKPAKPA SÈNANDÉ</small></div><h1 style="margin-top:14px">${salut()}, ${esc(prenom(D.utilisateur.nom))}</h1><div class="discret">${dateLongue(auj)}</div></div>${peut('reserver') ? '<button class="btn or" data-act="nouvelle"><i class="ti ti-plus"></i>Réservation</button>' : ''}</div></div>`;
  h += `<div class="kpis">${kpi('Logements occupés', etats.filter(x => x.e.cls === 'occupe').length, 'nb', 'sur ' + D.logements.length, 'ti-bed')}${kpi('Arrivées à faire', arr.length, 'nb', 'aujourd\'hui', 'ti-login')}${kpi('Départs à faire', dep.length, 'nb', 'aujourd\'hui', 'ti-logout')}${fin ? kpi('Argent du jour', encJour, 'fcfa', 'cautions comprises', 'ti-cash') : kpi('Pannes ouvertes', D.pannes.filter(p => p.statut === 'Ouverte').length, 'nb', '', 'ti-tool')}</div>`;
  h += `<div class="carte"><h3>Les logements aujourd'hui</h3><div class="grille-log">${etats.map(({l, e}) => `<div class="log e-${e.cls}"><b>${esc(l.code)}</b> <span class="discret">${esc(l.type)}</span><div class="etat">${esc(e.txt)}${e.cls === 'occupe' && pannesBloquantes(l.code).length ? ' · panne' : ''}</div>${e.r ? `<div class="discret">${esc(e.r.client_nom)}</div>` : ''}</div>`).join('')}</div></div>`;
  const liste = (titre, L, texte, bouton) => `<div class="carte"><h3>${titre} (${L.length})</h3>${L.length ? L.map(r => `<div class="rang"><div>${texte(r)}</div><div>${bouton(r)}</div></div>`).join('') : '<p class="discret" style="margin:0">Rien pour le moment.</p>'}</div>`;
  h += '<div class="deux-col">' + liste('Arrivées à faire', arr,
    r => `<b>${esc(r.logement)}</b> · ${esc(r.client_nom)} · ${esc(r.nuits)} nuit(s)${r.arrivee < auj ? ` <span class="badge rouge">prévue le ${dateFr(r.arrivee)}</span>` : ''}${fin ? `<div class="discret">Reste à payer : ${fcfa(r.reste)}</div>` : ''}`,
    r => peut('arrivee_depart') ? `<button class="btn or petit" data-act="arrivee" data-id="${esc(r.id)}">Faire l'arrivée</button>` : '') +
  liste('Départs à faire', dep,
    r => `<b>${esc(r.logement)}</b> · ${esc(r.client_nom)}${r.depart < auj ? ` <span class="badge rouge">prévu le ${dateFr(r.depart)}</span>` : ''}${fin && num(r.reste) > 0 ? `<div style="color:var(--rouge);font-size:13px">Reste à payer : ${fcfa(r.reste)}</div>` : ''}`,
    r => peut('arrivee_depart') ? `<button class="btn or petit" data-act="depart" data-id="${esc(r.id)}">Faire le départ</button>` : '') + '</div>';
  if (fin){
    const ns = D.reservations.filter(r => r.statut === 'En séjour' && num(r.reste) > 0);
    if (ns.length) h += `<div class="carte"><h3><i class="ti ti-alert-triangle" style="color:var(--rouge)"></i> Séjours pas entièrement payés</h3>${ns.map(r => `<div class="rang clic" data-act="detail" data-id="${esc(r.id)}"><div><b>${esc(r.logement)}</b> · ${esc(r.client_nom)}</div><b>${fcfa(r.reste)}</b></div>`).join('')}</div>`;
  }
  m.innerHTML = h;
  lancerDiapo();
}

/* ───── Planning ───── */
function vPlanning(m){
  const D = ETAT.D, debut = ETAT.planDebut, fin = peut('voir_finances');
  const jours = Array.from({length:14}, (_, i) => plusJours(debut, i)), jl = ['Di','Lu','Ma','Me','Je','Ve','Sa'];
  let h = entete('Planning', '14 jours à partir du ' + dateFr(debut), '<button class="btn petit" data-act="planPrec"><i class="ti ti-chevron-left"></i>7 j</button><button class="btn petit" data-act="planAuj">Aujourd\'hui</button><button class="btn petit" data-act="planSuiv">7 j<i class="ti ti-chevron-right"></i></button>');
  h += `<div class="carte"><div class="planning"><table><tr><th></th>${jours.map(j => `<th style="${j === D.aujourdhui ? 'color:var(--or2)' : ''}">${jl[new Date(j+'T00:00:00Z').getUTCDay()]}<br>${j.slice(8)}/${j.slice(5,7)}</th>`).join('')}</tr>`;
  D.logements.forEach(l => {
    h += `<tr><th style="text-align:left">${esc(l.code)}</th>`;
    jours.forEach(j => {
      const r = D.reservations.find(x => x.logement === l.code && x.statut !== 'Annulée' && x.arrivee <= j && j < x.depart);
      if (!r){ h += '<td></td>'; return; }
      const cls = r.statut === 'En séjour' ? 'p-sej' : r.statut === 'Terminée' ? 'p-fin' : 'p-res';
      h += `<td class="${cls}" title="${esc(r.client_nom)} — ${dateFr(r.arrivee)} au ${dateFr(r.depart)}"${fin ? ` data-act="detail" data-id="${esc(r.id)}"` : ''}>${(j === r.arrivee || j === debut) ? esc(String(r.client_nom).split(' ')[0]) : ''}</td>`;
    });
    h += '</tr>';
  });
  h += `</table></div><div class="ligne" style="margin-top:10px"><span class="badge or">Réservée</span><span class="badge bleu">En séjour</span><span class="badge">Terminée</span></div></div>`;
  m.innerHTML = h;
}

/* ───── Réservations ───── */
function vReservations(m){
  const D = ETAT.D;
  m.innerHTML = entete('Réservations', '', peut('reserver') ? '<button class="btn or" data-act="nouvelle"><i class="ti ti-plus"></i>Nouvelle réservation</button>' : '') +
    `<div class="carte"><div class="deux"><input id="rq" placeholder="Rechercher : client, téléphone, logement, n°"><select id="rs"><option value="actives">En cours et à venir</option><option value="Terminée">Terminées</option><option value="Annulée">Annulées</option><option value="toutes">Toutes</option></select></div><div id="rl" class="defile" style="margin-top:8px"></div></div>`;
  const lister = () => {
    const q = $('#rq').value.toLowerCase(), s = $('#rs').value;
    const L = D.reservations.filter(r => (s === 'toutes' || (s === 'actives' ? (r.statut === 'Réservée' || r.statut === 'En séjour') : r.statut === s)) &&
      (!q || [r.id, r.client_nom, r.telephone, r.logement].join(' ').toLowerCase().indexOf(q) >= 0))
      .sort((a,b) => s === 'actives' ? (a.arrivee < b.arrivee ? -1 : 1) : (a.arrivee > b.arrivee ? -1 : 1));
    $('#rl').innerHTML = L.length ? `<table class="tableau"><tr><th>N°</th><th>Logement</th><th>Client</th><th>Dates</th><th>Statut</th><th class="montant">Reste</th></tr>${L.map(r => `<tr class="clic" data-act="detail" data-id="${esc(r.id)}"><td>${esc(r.id)}</td><td>${esc(r.logement)}</td><td>${esc(r.client_nom)}</td><td>${dateFr(r.arrivee)} → ${dateFr(r.depart)}</td><td>${badge(r.statut)}</td><td class="montant">${fcfa(r.reste)}</td></tr>`).join('')}</table>` : '<p class="discret">Aucune réservation.</p>';
  };
  $('#rq').oninput = lister; $('#rs').onchange = lister; lister();
}

function formReservation(){
  const D = ETAT.D, auj = D.aujourdhui;
  modal(`<h2>Nouvelle réservation</h2><div id="m"></div>
    <div class="deux"><div><label for="f-log">Logement</label><select id="f-log">${D.logements.map(l => `<option value="${esc(l.code)}">${esc(l.code)} — ${esc(l.type)} (${esc(l.pers_base)} pers., max ${esc(l.pers_max)})</option>`).join('')}</select></div>
    <div><label for="f-pers">Nombre de personnes</label><input id="f-pers" type="number" min="1" value="1"></div></div>
    <div class="deux"><div><label for="f-arr">Arrivée</label><input id="f-arr" type="date" value="${auj}"></div><div><label for="f-dep">Départ</label><input id="f-dep" type="date" value="${plusJours(auj,1)}"></div></div>
    <div class="deux"><div><label for="f-nom">Nom du client</label><input id="f-nom"></div><div><label for="f-tel">Téléphone (WhatsApp)</label><input id="f-tel" type="tel" placeholder="01 XX XX XX XX"></div></div>
    <div class="deux"><div><label for="f-canal">Le client vient de</label><select id="f-canal">${options(CANAUX)}</select></div><div><label for="f-notes">Notes</label><input id="f-notes"></div></div>
    <img id="f-photo" class="photo-type" alt="Photo du type de logement" style="display:none">
    <div id="f-prix" style="margin-top:14px;padding:14px;border-radius:12px;background:var(--orpale)">Calcul du prix…</div>
    <label style="margin-top:12px;color:var(--texte)"><input type="checkbox" id="f-force">Prix différent (ex. : prix Booking ou Airbnb)</label>
    <div id="f-fz" class="deux" style="display:none"><div><label for="f-mt">Montant total du séjour</label><input id="f-mt" type="number" min="0"></div><div><label for="f-motif">Motif</label><input id="f-motif" placeholder="ex. : tarif Booking"></div></div>
    <div class="deux"><div><label for="f-ac">Acompte reçu maintenant (FCFA)</label><input id="f-ac" type="number" min="0" value="0"></div><div><label for="f-mode">Mode de paiement</label><select id="f-mode">${options(MODES)}</select></div></div>
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="f-ok">Enregistrer</button></div>`);
  let t;
  const photo = () => { const img = $('#f-photo'), l = D.logements.find(x => x.code === $('#f-log').value); if (!img || !l) return; img.src = photoUrl(l.type === 'Studio' ? 'st_ocre_lit' : 'cs_gris_salon'); img.style.display = 'block'; };
  $('#f-log').addEventListener('change', photo); photo();
  const recalc = () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      const z = $('#f-prix'); if (!z) return; z.textContent = 'Calcul…';
      try {
        const c = await appel('calculerPrix', ETAT.jeton, $('#f-log').value, $('#f-arr').value, $('#f-dep').value, $('#f-pers').value);
        z.innerHTML = `<div class="discret">${c.nuits} nuit(s) · formule ${esc(c.formule)} · ${fcfa(c.prixNuit)} / nuit</div>
          <div style="font-size:22px;font-weight:600;color:var(--or2);margin:4px 0">${fcfa(c.total)}</div>
          <div class="discret">Hébergement ${fcfa(c.hebergement)}${c.supplement ? ' · personnes en plus ' + fcfa(c.supplement) : ''}${c.taxe ? ' · taxe ' + fcfa(c.taxe) : ''} · caution ${fcfa(c.caution)}</div>
          ${c.electriciteClient ? '<div class="discret" style="margin-top:4px">Séjour au mois : électricité payée par le client (compteur prépayé).</div>' : ''}`;
      } catch(e){ z.innerHTML = `<span style="color:var(--rouge)">${esc(e.message)}</span>`; }
    }, 350);
  };
  ['#f-log','#f-arr','#f-dep','#f-pers'].forEach(s => { $(s).addEventListener('input', recalc); $(s).addEventListener('change', recalc); });
  $('#f-force').onchange = () => { $('#f-fz').style.display = $('#f-force').checked ? 'grid' : 'none'; };
  $('#f-ok').onclick = async () => {
    const b = $('#f-ok'); b.disabled = true;
    try {
      const r = await appel('creerReservation', ETAT.jeton, {logement: $('#f-log').value, arrivee: $('#f-arr').value, depart: $('#f-dep').value, personnes: $('#f-pers').value,
        client_nom: $('#f-nom').value, telephone: $('#f-tel').value, canal: $('#f-canal').value, notes: $('#f-notes').value,
        montant_force: $('#f-force').checked ? $('#f-mt').value : '', motif_force: $('#f-force').checked ? $('#f-motif').value : '', acompte: $('#f-ac').value, mode_acompte: $('#f-mode').value});
      fermer(); await rafraichir(); succes('Réservation ' + r.id + ' enregistrée.');
      if (r.recu) voirRecu(r.recu); else detailResa(r.id);
    } catch(e){ message('#m', e.message, 'err'); hautModal(); b.disabled = false; }
  };
  recalc();
}

function detailResa(id){
  const D = ETAT.D, r = D.reservations.find(x => x.id === id); if (!r) return;
  const encs = D.encaissements.filter(e => e.reservation_id === id);
  const l = (a, b) => `<div class="rang"><span class="discret">${a}</span><span style="text-align:right">${b}</span></div>`;
  modal(`<div class="entete" style="margin-bottom:6px"><div><h2 style="margin:0">${esc(r.client_nom)}</h2><div class="discret">${esc(r.id)} · ${esc(r.logement)}</div></div>${badge(r.statut)}</div>
    ${l('Téléphone', esc(r.telephone))}${l('Séjour', `${dateFr(r.arrivee)} → ${dateFr(r.depart)} · ${esc(r.nuits)} nuit(s) · ${esc(r.personnes)} pers.`)}
    ${l('Formule', esc(r.formule) + ' · ' + fcfa(r.prix_nuit) + ' / nuit' + (r.montant_force === 'OUI' ? '<br><i>Prix modifié : ' + esc(r.motif_force) + '</i>' : ''))}${l('Provenance', esc(r.canal))}
    ${l('Total du séjour', fcfa(r.total))}${l('Déjà payé', fcfa(r.paye))}${l('<b>Reste à payer</b>', `<b style="color:${num(r.reste) > 0 ? 'var(--rouge)' : 'var(--vert)'}">${fcfa(r.reste)}</b>`)}
    ${l('Caution', fcfa(r.caution) + ' · ' + esc(r.caution_statut) + (num(r.caution_retenue) > 0 ? ' (retenue ' + fcfa(r.caution_retenue) + ')' : ''))}
    ${r.notes ? l('Notes', esc(r.notes)) : ''}${r.etat_sortie ? l('État au départ', esc(r.etat_sortie)) : ''}${r.annule_motif ? l('Annulation', esc(r.annule_motif)) : ''}
    <h3 style="margin-top:14px">Paiements</h3>${encs.length ? encs.map(e => `<div class="rang clic" data-act="recu" data-id="${esc(e.numero)}"><span>${esc(e.numero)} · ${dateFr(e.date)} · ${esc(e.objet)}</span><span>${fcfa(e.montant)} ${e.statut === 'Annulé' ? badge('Annulé') : ''}</span></div>`).join('') : '<p class="discret">Aucun paiement.</p>'}
    <div class="ligne" style="margin-top:14px">
      ${peut('encaisser') && r.statut !== 'Annulée' ? `<button class="btn" data-act="encaisser" data-id="${esc(r.id)}"><i class="ti ti-cash"></i>Encaisser</button>` : ''}
      ${peut('arrivee_depart') && r.statut === 'Réservée' ? `<button class="btn or" data-act="arrivee" data-id="${esc(r.id)}">Faire l'arrivée</button>` : ''}
      ${peut('arrivee_depart') && r.statut === 'En séjour' ? `<button class="btn or" data-act="depart" data-id="${esc(r.id)}">Faire le départ</button>` : ''}
      ${peut('annuler') && r.statut === 'Réservée' ? `<button class="btn rouge" data-act="annulerResa" data-id="${esc(r.id)}">Annuler</button>` : ''}
      <button class="btn fantome" data-act="fermer">Fermer</button></div>`);
}

function formEncaisser(id){
  const r = ETAT.D.reservations.find(x => x.id === id); if (!r) return;
  modal(`<h2>Encaisser</h2><div class="discret">${esc(r.id)} · ${esc(r.client_nom)} · reste ${fcfa(r.reste)}</div><div id="m"></div>
    <div class="deux"><div><label for="e-obj">Objet</label><select id="e-obj">${options(['Solde','Acompte','Supplément','Autre'], r.statut === 'Réservée' ? 'Acompte' : 'Solde')}</select></div>
    <div><label for="e-mt">Montant (FCFA)</label><input id="e-mt" type="number" min="0" value="${Math.max(0, num(r.reste))}"></div></div>
    <label for="e-mode">Mode de paiement</label><select id="e-mode">${options(MODES)}</select>
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="e-ok">Encaisser et faire le reçu</button></div>`);
  $('#e-ok').onclick = async () => {
    $('#e-ok').disabled = true;
    try { const n = await appel('encaisser', ETAT.jeton, id, $('#e-obj').value, $('#e-mt').value, $('#e-mode').value); fermer(); await rafraichir(); voirRecu(n); }
    catch(e){ message('#m', e.message, 'err'); $('#e-ok').disabled = false; }
  };
}

function formArrivee(id){
  const r = ETAT.D.reservations.find(x => x.id === id); if (!r) return;
  modal(`<h2>Arrivée · ${esc(r.logement)}</h2><div class="discret">${esc(r.client_nom)} · ${dateFr(r.arrivee)} → ${dateFr(r.depart)} · total ${fcfa(r.total)}, déjà payé ${fcfa(r.paye)}</div><div id="m"></div>
    <h3 style="margin-top:14px">Pièce d'identité (obligatoire)</h3>
    <div class="deux"><div><label for="a-pt">Type</label><select id="a-pt">${options(PIECES)}</select></div><div><label for="a-pn">Numéro</label><input id="a-pn"></div></div>
    <label for="a-nat">Nationalité</label><input id="a-nat">
    <h3 style="margin-top:14px">Paiement du séjour</h3>
    <div class="deux"><div><label for="a-sol">Montant encaissé maintenant</label><input id="a-sol" type="number" min="0" value="${Math.max(0, num(r.reste))}"></div><div><label for="a-msol">Mode</label><select id="a-msol">${options(MODES)}</select></div></div>
    <label for="a-mot">Si tout n'est pas payé, pourquoi ?</label><input id="a-mot" placeholder="ex. : payé sur Booking">
    <h3 style="margin-top:14px">Caution</h3>
    <div class="deux"><div><label for="a-cau">Caution reçue (FCFA)</label><input id="a-cau" type="number" min="0" value="${num(r.caution)}"></div><div><label for="a-mcau">Mode</label><select id="a-mcau">${options(MODES)}</select></div></div>
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="a-ok">Valider l'arrivée</button></div>`);
  $('#a-ok').onclick = async () => {
    $('#a-ok').disabled = true;
    try {
      const recus = await appel('faireArrivee', ETAT.jeton, id, {piece_type: $('#a-pt').value, piece_numero: $('#a-pn').value, nationalite: $('#a-nat').value,
        solde: $('#a-sol').value, mode_solde: $('#a-msol').value, motif_reste: $('#a-mot').value, caution: $('#a-cau').value, mode_caution: $('#a-mcau').value});
      fermer(); await rafraichir(); succes('Arrivée enregistrée pour ' + r.client_nom + '.');
      if (recus.length) voirRecu(recus[0]);
    } catch(e){ message('#m', e.message, 'err'); hautModal(); $('#a-ok').disabled = false; }
  };
}

function formDepart(id){
  const r = ETAT.D.reservations.find(x => x.id === id); if (!r) return;
  const cp = r.caution_statut === 'Perçue';
  modal(`<h2>Départ · ${esc(r.logement)}</h2><div class="discret">${esc(r.client_nom)}</div><div id="m"></div>
    ${num(r.reste) > 0 ? `<div class="msg err">Il reste ${fcfa(r.reste)} à payer. Encaissez-le d'abord ou indiquez le motif.</div><label for="d-mot">Motif du reste non payé</label><input id="d-mot">` : ''}
    <h3 style="margin-top:14px">Contrôle du logement</h3>
    ${CONTROLES.map((c, i) => `<label style="color:var(--texte)"><input type="checkbox" class="d-c" value="${esc(c)}" id="dc${i}">${esc(c)}</label>`).join('')}
    <label for="d-rq">Remarques (dégâts, objets manquants…)</label><input id="d-rq">
    ${cp ? `<h3 style="margin-top:14px">Caution : ${fcfa(r.caution)}</h3><div class="deux"><div><label for="d-ret">Montant retenu (0 si tout va bien)</label><input id="d-ret" type="number" min="0" value="0"></div><div><label for="d-mr">Caution rendue par</label><select id="d-mr">${options(MODES)}</select></div></div><label for="d-mret">Motif de la retenue</label><input id="d-mret">` : '<p class="discret">Aucune caution perçue.</p>'}
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="d-ok">Valider le départ</button></div>`);
  $('#d-ok').onclick = async () => {
    $('#d-ok').disabled = true;
    const controles = Array.from(document.querySelectorAll('.d-c')).map(c => (c.checked ? '✔ ' : '✘ ') + c.value);
    try {
      const recus = await appel('faireDepart', ETAT.jeton, id, {controles, remarques: $('#d-rq').value, motif_reste: $('#d-mot') ? $('#d-mot').value : '',
        retenue: $('#d-ret') ? $('#d-ret').value : 0, motif_retenue: $('#d-mret') ? $('#d-mret').value : '', mode_remboursement: $('#d-mr') ? $('#d-mr').value : ''});
      fermer(); await rafraichir(); succes('Départ enregistré. ' + r.logement + ' est à nettoyer.');
      if (recus.length) voirRecu(recus[0]);
    } catch(e){ message('#m', e.message, 'err'); hautModal(); $('#d-ok').disabled = false; }
  };
}

/* ───── Reçus ───── */
function vEncaissements(m){
  m.innerHTML = entete('Reçus', 'Tous les paiements enregistrés', `<select id="ep" style="width:auto"><option value="0">Aujourd'hui</option><option value="6">7 derniers jours</option><option value="29">30 derniers jours</option><option value="89">90 derniers jours</option></select>`) + '<div class="carte"><div id="el" class="defile"></div></div>';
  const lister = () => {
    const D = ETAT.D, depuis = plusJours(D.aujourdhui, -Number($('#ep').value));
    const L = D.encaissements.filter(e => e.date >= depuis).sort((a,b) => a.numero > b.numero ? -1 : 1);
    const tot = L.filter(e => e.statut === 'Valide').reduce((s, e) => s + num(e.montant), 0);
    $('#el').innerHTML = L.length ? `<div class="discret" style="margin-bottom:6px">Total des reçus valides : <b style="color:var(--texte)">${fcfa(tot)}</b></div><table class="tableau"><tr><th>N°</th><th>Date</th><th>Client</th><th>Objet</th><th>Mode</th><th class="montant">Montant</th></tr>${L.map(e => `<tr class="clic" data-act="recu" data-id="${esc(e.numero)}" style="${e.statut === 'Annulé' ? 'text-decoration:line-through;opacity:.6' : ''}"><td>${esc(e.numero)}</td><td>${dateFr(e.date)} ${esc(e.heure)}</td><td>${esc(e.client_nom)}</td><td>${esc(e.objet)}</td><td>${esc(e.mode)}</td><td class="montant">${fcfa(e.montant)}</td></tr>`).join('')}</table>` : '<p class="discret">Aucun paiement sur cette période.</p>';
  };
  $('#ep').onchange = lister; lister();
}

function lienWa(tel, txt){
  let n = String(tel || '').replace(/[^\d+]/g, '');
  if (n.indexOf('+') === 0) n = n.slice(1); else if (n.indexOf('00') === 0) n = n.slice(2);
  else if (n.length === 10 && n.indexOf('01') === 0) n = '229' + n; else if (n.length === 8) n = '22901' + n;
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(txt);
}

function voirRecu(numero){
  const D = ETAT.D, e = D.encaissements.find(x => x.numero === numero); if (!e) return;
  const r = D.reservations.find(x => x.id === e.reservation_id);
  const titre = (num(e.montant) < 0 ? 'BON DE REMBOURSEMENT' : 'REÇU') + ' N° ' + e.numero;
  const texte = 'Résidence Lauviah — ' + titre + ' du ' + dateFr(e.date) + '\nClient : ' + e.client_nom + (r ? '\nSéjour : ' + r.logement + ' du ' + dateFr(r.arrivee) + ' au ' + dateFr(r.depart) : '') +
    '\n' + e.objet + ' : ' + fcfa(Math.abs(num(e.montant))) + ' (' + e.mode + ')' + (r ? '\nReste à payer : ' + fcfa(r.reste) : '') + '\nMerci de votre confiance.';
  const l = (a, b) => `<tr><td style="color:#666">${a}</td><td>${b}</td></tr>`;
  modal(`<div class="recu"><div style="text-align:center;border-bottom:1px solid #ddd;padding-bottom:10px">
      <div class="marque" style="color:#8a6a2a;font-size:24px">LAUVIAH<small style="color:#666">RÉSIDENCE</small></div>
      <div style="font-size:10px;color:#666;letter-spacing:.14em;margin-top:6px">CONFORT • MODERNITÉ • SÉRÉNITÉ</div>
      <div class="discret">${esc(D.params.adresse)}${D.params.telephone_residence ? ' — ' + esc(D.params.telephone_residence) : ''}</div></div>
      <h2 style="text-align:center;margin:14px 0;color:#111">${esc(titre)}</h2>
      ${e.statut === 'Annulé' ? `<p style="text-align:center;color:#b3261e;font-weight:600">ANNULÉ — ${esc(e.motif_annulation)}</p>` : ''}
      <table style="width:100%;border-collapse:collapse">${l('Date', dateFr(e.date) + ' à ' + esc(e.heure))}${l('Client', esc(e.client_nom))}${r ? l('Séjour', esc(r.logement) + ' — du ' + dateFr(r.arrivee) + ' au ' + dateFr(r.depart) + ' (' + esc(r.nuits) + ' nuit(s))') : ''}
      ${l('Objet', esc(e.objet))}${l('<b>Montant</b>', '<b>' + fcfa(Math.abs(num(e.montant))) + '</b>')}${l('Mode', esc(e.mode))}
      ${r ? l('Total du séjour', fcfa(r.total)) + l('Payé à ce jour', fcfa(r.paye)) + l('Reste à payer', fcfa(r.reste)) : ''}${l('Établi par', esc(e.saisi_par))}</table>
      <p style="font-size:11px;color:#666;text-align:center;margin-top:14px">Merci de votre confiance.</p></div>
    <div class="ligne no-print" style="justify-content:center;margin-top:14px">
      <button class="btn" data-act="imprimer"><i class="ti ti-printer"></i>Imprimer / PDF</button>
      ${r && r.telephone ? `<a class="btn or" target="_blank" rel="noopener" href="${esc(lienWa(r.telephone, texte))}"><i class="ti ti-brand-whatsapp"></i>WhatsApp</a>` : ''}
      ${peut('annuler') && e.statut === 'Valide' ? `<button class="btn rouge" data-act="annulerRecu" data-id="${esc(e.numero)}">Annuler ce reçu</button>` : ''}
      <button class="btn fantome" data-act="fermer">Fermer</button></div>`);
  document.body.classList.add('recu-ouvert');
}

/* ───── Caisse ───── */
function vCaisse(m){
  const D = ETAT.D, moi = D.utilisateur.login;
  const clotures = D.caisse.filter(c => c.type === 'Clôture');
  const aConf = clotures.filter(c => c.statut === 'À confirmer');
  const derniere = clotures.slice().sort((a,b) => a.id > b.id ? -1 : 1)[0];
  let h = entete('Caisse', 'Espèces de la réception', peut('caisse') ? '<button class="btn or" data-act="cloture"><i class="ti ti-lock"></i>Clôturer la caisse</button>' : '');
  if (D.caisseTheorique !== null || derniere){
    h += '<div class="kpis">';
    if (D.caisseTheorique !== null) h += kpi('Espèces attendues en caisse', D.caisseTheorique, 'fcfa', 'calcul automatique', 'ti-cash');
    if (derniere) h += kpi('Dernière clôture', derniere.montant, 'fcfa', dateFr(derniere.date) + ' · ' + esc(derniere.statut), 'ti-lock');
    if (derniere && derniere.ecart !== undefined) h += kpi('Écart de la dernière clôture', derniere.ecart, 'fcfa', num(derniere.ecart) === 0 ? 'aucun écart' : esc(derniere.commentaire), 'ti-scale', num(derniere.ecart) === 0 ? '' : 'baisse');
    h += '</div>';
  }
  if (peut('caisse')) h += `<div class="carte"><h3>Comment ça marche</h3><p class="discret" style="margin:0 0 10px">Le soir, comptez les espèces <b>sans regarder le montant attendu</b>, puis clôturez. Une deuxième personne (gérant, réception ou propriétaire) recompte et confirme avec son propre compte.</p><div class="ligne"><button class="btn" data-act="versement"><i class="ti ti-building-bank"></i>Versement</button><button class="btn fantome" data-act="fond">Fond de caisse initial</button></div></div>`;
  h += `<div class="carte"><h3>Clôtures à confirmer</h3>${aConf.length ? aConf.map(c => `<div class="rang"><div><b>${fcfa(c.montant)}</b> comptés le ${dateFr(c.date)} à ${esc(c.heure)} par ${esc(c.par)}</div>${peut('confirmer_caisse') && c.par !== moi ? `<button class="btn or petit" data-act="confirmerCaisse" data-id="${esc(c.id)}">J'ai recompté, je confirme</button>` : '<span class="discret">en attente</span>'}</div>`).join('') : '<p class="discret" style="margin:0">Rien à confirmer.</p>'}</div>`;
  if (peut('voir_finances')){
    const L = D.caisse.slice().sort((a,b) => a.id > b.id ? -1 : 1);
    h += `<div class="carte"><h3>Historique</h3>${L.length ? `<div class="defile"><table class="tableau"><tr><th>Date</th><th>Type</th><th class="montant">Montant</th><th>Écart</th><th>Par</th><th>Statut</th></tr>${L.map(c => `<tr><td>${dateFr(c.date)} ${esc(c.heure)}</td><td>${esc(c.type)}${c.destination ? '<div class="discret">' + esc(c.destination) + '</div>' : ''}</td><td class="montant">${fcfa(c.montant)}</td><td>${c.type === 'Clôture' ? `<span style="color:${num(c.ecart) === 0 ? 'var(--vert)' : 'var(--rouge)'}">${fcfa(c.ecart)}</span>` : ''}</td><td>${esc(c.par)}${c.confirme_par ? '<div class="discret">confirmé : ' + esc(c.confirme_par) + '</div>' : ''}</td><td>${badge(c.statut)}</td></tr>`).join('')}</table></div>` : '<p class="discret">Aucun mouvement.</p>'}</div>`;
  }
  m.innerHTML = h;
}

function formCloture(){
  modal(`<h2>Clôturer la caisse</h2><p class="discret">Comptez les billets et les pièces, puis indiquez le total.</p><div id="m"></div>
    <label for="k-mt">Montant compté (FCFA)</label><input id="k-mt" type="number" min="0">
    <label for="k-com">Commentaire (obligatoire s'il y a un écart)</label><input id="k-com">
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="k-ok">Clôturer</button></div>`);
  $('#k-ok').onclick = async () => {
    try { const r = await appel('cloturerCaisse', ETAT.jeton, $('#k-mt').value, $('#k-com').value); fermer(); await rafraichir(); succes(r.ecart === 0 ? 'Caisse juste. Une autre personne doit maintenant recompter et confirmer.' : 'Clôture enregistrée avec un écart de ' + fcfa(r.ecart) + '.'); }
    catch(e){ message('#m', e.message, 'err'); }
  };
}

function formMouvement(type){
  modal(`<h2>${type === 'Versement' ? 'Versement' : 'Fond de caisse initial'}</h2><p class="discret">${type === 'Versement' ? 'Argent sorti de la caisse pour être déposé ou remis au propriétaire.' : 'Monnaie laissée dans la caisse au démarrage.'}</p><div id="m"></div>
    <label for="v-mt">Montant (FCFA)</label><input id="v-mt" type="number" min="0">
    ${type === 'Versement' ? `<label for="v-de">Destination</label><select id="v-de">${options(ETAT.D.destinations)}</select>` : ''}
    <label for="v-com">Commentaire</label><input id="v-com" placeholder="ex. : bordereau n°…">
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="v-ok">Enregistrer</button></div>`);
  $('#v-ok').onclick = () => executer(appel('mouvementCaisse', ETAT.jeton, type, $('#v-mt').value, $('#v-de') ? $('#v-de').value : '', $('#v-com').value));
}

/* ───── Dépenses ───── */
function vDepenses(m){
  const D = ETAT.D, depuis = plusJours(D.aujourdhui, -(ETAT.depJours - 1));
  const L = D.depenses.filter(d => d.date >= depuis).sort((a,b) => a.id > b.id ? -1 : 1);
  const val = L.filter(d => d.statut !== 'Annulée'), tot = val.reduce((s,d) => s + num(d.montant), 0);
  const parCat = {}; val.forEach(d => parCat[d.categorie] = (parCat[d.categorie] || 0) + num(d.montant));
  const aCtrl = D.depenses.filter(d => d.statut === 'À contrôler');
  const pills = `<div class="pilules">${[7,30,90].map(j => `<button data-act="depJours" data-id="${j}" class="${ETAT.depJours === j ? 'on' : ''}">${j} j</button>`).join('')}</div>`;
  let h = entete('Dépenses', 'Seuil de contrôle par le propriétaire : ' + fcfa(D.params.seuil_controle_depense), pills + (peut('depenses') ? '<button class="btn or" data-act="nouvelleDepense"><i class="ti ti-plus"></i>Dépense</button>' : ''));
  if (aCtrl.length) h += `<div class="carte" style="border-color:var(--or)"><h3><i class="ti ti-eye-check" style="color:var(--or)"></i> À contrôler par le propriétaire (${aCtrl.length})</h3>${aCtrl.map(d => `<div class="rang"><div class="clic" data-act="depense" data-id="${esc(d.id)}"><b>${fcfa(d.montant)}</b> · ${esc(d.categorie)}<div class="discret">${dateFr(d.date)} · ${esc(d.description || d.fournisseur)} · saisi par ${esc(d.saisi_par)}</div></div>${peut('controler_depense') ? `<div class="ligne"><button class="btn or petit" data-act="valider" data-id="${esc(d.id)}">Valider</button><button class="btn rouge petit" data-act="contester" data-id="${esc(d.id)}">Contester</button></div>` : ''}</div>`).join('')}</div>`;
  const max = Math.max(1, ...Object.values(parCat));
  h += `<div class="deux-col"><div class="carte"><div class="kpi-tete"><span>Total sur ${ETAT.depJours} jours</span><i class="ti ti-wallet"></i></div><div class="val" data-compte="${tot}" data-format="fcfa">${fcfa(tot)}</div><div style="margin-top:12px">${Object.keys(parCat).sort((a,b) => parCat[b] - parCat[a]).map(k => barre(k, parCat[k], max)).join('') || '<p class="discret">Aucune dépense.</p>'}</div></div>
    <div class="carte"><h3>Liste</h3>${L.length ? L.map(d => `<div class="rang clic" data-act="depense" data-id="${esc(d.id)}"><div>${esc(d.categorie)}${d.logement ? ' · ' + esc(d.logement) : ''}<div class="discret">${dateFr(d.date)} · ${esc(d.mode)}</div></div><div style="text-align:right">${fcfa(d.montant)}<div>${badge(d.statut)}</div></div></div>`).join('') : '<p class="discret">Aucune dépense sur cette période.</p>'}</div></div>`;
  m.innerHTML = h; animerBarres();
}

function barre(lb, v, max, suffixe){ return `<div class="barre"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(lb)}</span><div class="piste"><span data-l="${Math.round(v / max * 100)}"></span></div><span>${suffixe !== undefined ? suffixe : fcfa(v)}</span></div>`; }
function animerBarres(){ requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.piste span[data-l]').forEach(s => s.style.width = s.dataset.l + '%'))); }

function formDepense(){
  const D = ETAT.D;
  modal(`<h2>Nouvelle dépense</h2><div id="m"></div>
    <div class="deux"><div><label for="x-cat">Catégorie</label><select id="x-cat">${options(D.categories)}</select></div><div><label for="x-mt">Montant (FCFA)</label><input id="x-mt" type="number" min="0"></div></div>
    <div class="deux"><div><label for="x-mode">Payé par</label><select id="x-mode">${options(MODES)}</select></div><div><label for="x-log">Logement concerné</label><select id="x-log"><option value="">— aucun —</option>${D.logements.map(l => `<option>${esc(l.code)}</option>`).join('')}</select></div></div>
    <div class="deux"><div><label for="x-fo">Fournisseur</label><input id="x-fo"></div><div><label for="x-de">Description</label><input id="x-de"></div></div>
    <p class="discret">Au-delà de ${fcfa(D.params.seuil_controle_depense)}, la dépense sera contrôlée par le propriétaire.</p>
    <div class="ligne droite"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="x-ok">Enregistrer</button></div>`);
  $('#x-ok').onclick = () => executer(appel('ajouterDepense', ETAT.jeton, {categorie: $('#x-cat').value, montant: $('#x-mt').value, mode: $('#x-mode').value, logement: $('#x-log').value, fournisseur: $('#x-fo').value, description: $('#x-de').value}), 'Dépense enregistrée.');
}

function detailDepense(id){
  const d = ETAT.D.depenses.find(x => x.id === id); if (!d) return;
  const l = (a, b) => b ? `<div class="rang"><span class="discret">${a}</span><span style="text-align:right">${b}</span></div>` : '';
  modal(`<div class="entete" style="margin-bottom:6px"><div><h2 style="margin:0">${fcfa(d.montant)}</h2><div class="discret">${esc(d.id)} · ${esc(d.categorie)}</div></div>${badge(d.statut)}</div>
    ${l('Date', dateFr(d.date) + ' ' + esc(d.heure))}${l('Payé par', esc(d.mode))}${l('Logement', esc(d.logement))}${l('Fournisseur', esc(d.fournisseur))}${l('Description', esc(d.description))}${l('Saisi par', esc(d.saisi_par))}
    ${l('Contrôle', d.controle_par ? esc(d.controle_par) + ' le ' + esc(d.controle_le) : '')}${l('Motif', esc(d.motif))}
    <div class="ligne" style="margin-top:14px">${peut('controler_depense') && d.statut === 'À contrôler' ? `<button class="btn or" data-act="valider" data-id="${esc(d.id)}">Valider</button><button class="btn rouge" data-act="contester" data-id="${esc(d.id)}">Contester</button>` : ''}
    ${peut('annuler') && d.statut !== 'Annulée' ? `<button class="btn rouge" data-act="annulerDepense" data-id="${esc(d.id)}">Annuler la dépense</button>` : ''}<button class="btn fantome" data-act="fermer">Fermer</button></div>`);
}

/* ───── Ménage ───── */
function tachesMenage(){
  const D = ETAT.D, auj = D.aujourdhui;
  return D.logements.map(l => {
    const sej = D.reservations.find(r => r.logement === l.code && r.statut === 'En séjour');
    const derniers = D.menage.filter(x => x.logement === l.code && x.type !== 'Contrôle').sort((a,b) => (a.date + a.heure) > (b.date + b.heure) ? -1 : 1);
    if (l.etat_menage === 'À nettoyer') return {l, type:'Départ', due:true, texte:'Nettoyage complet après départ'};
    if (sej){
      const ecart = derniers.length ? ecartJours(derniers[0].date, auj) : 99;
      const freq = sej.formule === 'Mois' ? (D.params.menage_mois_jours || 3) : 1;
      return {l, sej, type:'Séjour', due: ecart >= freq, texte: ecart >= freq ? 'Ménage du séjour à faire' : (ecart === 0 ? 'Ménage fait aujourd\'hui' : 'Prochain ménage dans ' + (freq - ecart) + ' j')};
    }
    return {l, type:'Libre', due:false, texte:'Libre et propre'};
  });
}

function vMenage(m){
  const T = tachesMenage(), aFaire = T.filter(t => t.due), D = ETAT.D;
  const faits = D.menage.filter(x => x.date === D.aujourdhui).sort((a,b) => a.heure > b.heure ? -1 : 1);
  let h = entete('Ménage', aFaire.length ? aFaire.length + ' logement(s) à faire aujourd\'hui' : 'Tout est fait pour aujourd\'hui', '<button class="btn" data-act="panne"><i class="ti ti-tool"></i>Signaler une panne</button>');
  h += `<div class="grille-log" style="margin-bottom:14px">${T.map(t => `<div class="log ${t.due ? (t.type === 'Départ' ? 'e-nettoyer' : 'e-attendu') : (t.sej ? 'e-occupe' : 'e-libre')}">
    <b>${esc(t.l.code)}</b> <span class="discret">${esc(t.l.type)}</span><div class="etat">${esc(t.texte)}</div>${t.sej ? `<div class="discret">${esc(t.sej.client_nom)}</div>` : ''}
    <div style="margin-top:8px">${t.due ? `<button class="btn or petit" data-act="menageFait" data-id="${esc(t.l.code)}" data-type="${t.type}">${t.type === 'Départ' ? 'Nettoyage terminé' : 'Ménage fait'}</button>` : (t.type === 'Libre' ? `<button class="btn fantome petit" data-act="utilise" data-id="${esc(t.l.code)}">Trouvé utilisé ?</button>` : '')}</div></div>`).join('')}</div>`;
  h += `<div class="carte"><h3>Fait aujourd'hui (${faits.length})</h3>${faits.length ? faits.map(x => `<div class="rang"><div><b>${esc(x.logement)}</b> · ${esc(x.type)}${x.constat === 'Utilisé' ? ' <span class="badge rouge">trouvé utilisé</span>' : ''}<div class="discret">${esc(x.heure)} · ${esc(x.fait_par)}${x.linge === 'OUI' ? ' · linge changé' : ''}${x.remarque ? ' · ' + esc(x.remarque) : ''}</div></div></div>`).join('') : '<p class="discret" style="margin:0">Rien pour le moment.</p>'}</div>`;
  m.innerHTML = h;
}

function formMenage(code, type){
  modal(`<h2>${esc(code)} · ${type === 'Départ' ? 'nettoyage après départ' : 'ménage du séjour'}</h2><div id="m"></div>
    <label style="color:var(--texte)"><input type="checkbox" id="mn-l" ${type === 'Départ' ? 'checked' : ''}>Draps et serviettes changés</label>
    <label for="mn-r">Remarque (objet oublié, chose abîmée…)</label><input id="mn-r">
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="mn-ok">Valider</button></div>`);
  $('#mn-ok').onclick = () => executer(appel('menageFait', ETAT.jeton, code, type, $('#mn-l').checked, $('#mn-r').value), code + ' : ménage enregistré.');
}

/* ───── Pannes ───── */
function vPannes(m){
  const D = ETAT.D, ouv = D.pannes.filter(p => p.statut === 'Ouverte').sort((a,b) => (a.urgence === 'Bloquante' ? -1 : 1)), reg = D.pannes.filter(p => p.statut === 'Réglée').sort((a,b) => a.id > b.id ? -1 : 1);
  const ligne = p => `<div class="rang"><div><b>${esc(p.logement)}</b> · ${esc(p.description)} ${badge(p.urgence)}<div class="discret">${dateFr(p.date)} · signalée par ${esc(p.signale_par)}${p.regle_par ? ' · réglée par ' + esc(p.regle_par) + (num(p.cout) ? ' · ' + fcfa(p.cout) : '') : ''}</div></div>${p.statut === 'Ouverte' && peut('pannes_regler') ? `<button class="btn or petit" data-act="regler" data-id="${esc(p.id)}">Réglée</button>` : ''}</div>`;
  m.innerHTML = entete('Pannes', ouv.length + ' panne(s) en cours', '<button class="btn or" data-act="panne"><i class="ti ti-plus"></i>Signaler une panne</button>') +
    `<div class="carte"><h3>En cours</h3>${ouv.length ? ouv.map(ligne).join('') : '<p class="discret" style="margin:0">Aucune panne en cours.</p>'}</div>
     <div class="carte"><h3>Réglées (30 derniers jours)</h3>${reg.length ? reg.map(ligne).join('') : '<p class="discret" style="margin:0">Aucune.</p>'}</div>`;
}

function formPanne(code){
  const D = ETAT.D, liste = D.logements.map(l => l.code).concat(['Parties communes']);
  modal(`<h2>Signaler une panne</h2><div id="m"></div>
    <div class="deux"><div><label for="pa-l">Où ?</label><select id="pa-l">${options(liste, code && code !== 'undefined' ? code : '')}</select></div><div><label for="pa-u">Urgence</label><select id="pa-u"><option value="Normale">Normale</option><option value="Bloquante">Bloquante (logement inutilisable)</option></select></div></div>
    <label for="pa-d">Description</label><input id="pa-d" placeholder="ex. : climatiseur ne refroidit plus">
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="pa-ok">Signaler</button></div>`);
  $('#pa-ok').onclick = () => executer(appel('signalerPanne', ETAT.jeton, $('#pa-l').value, $('#pa-d').value, $('#pa-u').value), 'Panne signalée.');
}

function formReglerPanne(id){
  const p = ETAT.D.pannes.find(x => x.id === id); if (!p) return;
  modal(`<h2>Panne réglée</h2><div class="discret">${esc(p.logement)} · ${esc(p.description)}</div><div id="m"></div>
    <div class="deux"><div><label for="rg-c">Coût de la réparation (0 si gratuit)</label><input id="rg-c" type="number" min="0" value="0"></div><div><label for="rg-m">Payé par</label><select id="rg-m">${options(MODES)}</select></div></div>
    <label for="rg-co">Ce qui a été fait</label><input id="rg-co">
    <p class="discret">Si un coût est indiqué, la dépense est créée automatiquement.</p>
    <div class="ligne droite"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="rg-ok">Valider</button></div>`);
  $('#rg-ok').onclick = () => executer(appel('reglerPanne', ETAT.jeton, id, $('#rg-c').value, $('#rg-m').value, $('#rg-co').value), 'Panne réglée.');
}

/* ───── Tableau de bord ───── */
const PERIODES = [['mois','Ce mois'],['7j','7 jours'],['30j','30 jours'],['mois_precedent','Mois dernier']];
const BORD = (function(){
  let D = null;
const OBJETS_PAIEMENT = ['Acompte', 'Solde', 'Supplément', 'Autre'];
const CATEGORIES = ['Électricité (recharge compteur)', 'Eau', 'Internet', 'Carburant groupe', 'Produits ménage et accueil',
  'Linge', 'Entretien et réparations', 'Salaires', 'CNSS', 'Taxe de nuitée reversée', 'Commission plateforme',
  'Publicité', 'Autre'];
function n_(v) {
  const x = Number(String(v === undefined || v === null ? '' : v).replace(/\s/g, '').replace(',', '.'));
  return isNaN(x) ? 0 : x;
}
function nbJours_(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}
function ajouterJours_(d, n) {
  return new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}
function dateValide_(d) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d)) && !isNaN(Date.parse(d + 'T00:00:00Z')); }

function prochainId_(ids, prefixe, largeur) {
  let max = 0;
  ids.forEach(function (i) {
    const m = String(i).match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return prefixe + String(max + 1).padStart(largeur, '0');
}
function fr_(d) { d = String(d || ''); return d.length >= 10 ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : d; }

function statistiques_(debut, fin) {
  if (!dateValide_(debut) || !dateValide_(fin) || fin < debut) throw new Error('Période invalide.');
  const jours = nbJours_(debut, fin) + 1;
  if (jours > 92) throw new Error('Période trop longue (92 jours au maximum).');
  const finExcl = ajouterJours_(fin, 1), auj = aujourdhui_();
  const dans = function (d) { return d >= debut && d <= fin; };
  const logs = lire_('Logements').filter(function (l) { return l.actif !== 'NON'; });
  const resas = lire_('Reservations').filter(function (r) { return r.statut !== 'Annulée'; });
  const encs = lire_('Encaissements');
  const deps = lire_('Depenses').filter(function (d) { return d.statut !== 'Annulée'; });
  const caisse = lire_('Caisse'), menage = lire_('Menage'), pannes = lire_('Pannes');
  const liste = [];
  for (let i = 0; i < jours; i++) liste.push(ajouterJours_(debut, i));

  let nuits = 0, ca = 0, taxeDue = 0;
  const parLog = {}, carte = {}, parCanal = {};
  logs.forEach(function (l) {
    parLog[l.code] = { code: l.code, type: l.type, nuits: 0, ca: 0, electricite: 0 };
    carte[l.code] = liste.map(function () { return ''; });
  });
  resas.forEach(function (r) {
    const nTot = n_(r.nuits) || nbJours_(r.arrivee, r.depart);
    const a = r.arrivee > debut ? r.arrivee : debut;
    const b = r.depart < finExcl ? r.depart : finExcl;
    const n = Math.max(0, nbJours_(a, b));
    if (!n || !nTot) return;
    const ht = (n_(r.total) - n_(r.taxe)) / nTot;
    nuits += n; ca += ht * n; taxeDue += n_(r.taxe) / nTot * n;
    if (parLog[r.logement]) { parLog[r.logement].nuits += n; parLog[r.logement].ca += ht * n; }
    const k = r.canal || 'Autre';
    if (!parCanal[k]) parCanal[k] = { canal: k, reservations: 0, nuits: 0 };
    parCanal[k].nuits += n;
    if (dans(r.arrivee)) parCanal[k].reservations++;
    if (carte[r.logement]) liste.forEach(function (j, i) {
      if (j >= r.arrivee && j < r.depart) carte[r.logement][i] = r.statut === 'Réservée' ? 'R' : 'O';
    });
  });

  const serie = liste.map(function () { return 0; });
  let encaisse = 0;
  const annules = [];
  encs.forEach(function (e) {
    if (!dans(e.date)) return;
    if (e.statut === 'Annulé') { annules.push(e.numero + ' (' + fmt_(e.montant) + ' FCFA)'); return; }
    if (OBJETS_PAIEMENT.indexOf(e.objet) < 0) return;
    encaisse += n_(e.montant);
    serie[nbJours_(debut, e.date)] += n_(e.montant);
  });
  let cautions = 0;
  resas.forEach(function (r) { if (r.depart_fait_le && dans(r.depart_fait_le.slice(0, 10))) cautions += n_(r.caution_retenue); });

  let depenses = 0, taxeReversee = 0;
  const parCat = {};
  deps.forEach(function (d) {
    if (!dans(d.date)) return;
    const m = n_(d.montant);
    depenses += m;
    parCat[d.categorie] = (parCat[d.categorie] || 0) + m;
    if (d.categorie === 'Taxe de nuitée reversée') taxeReversee += m;
    if (d.categorie === CATEGORIES[0] && parLog[d.logement]) parLog[d.logement].electricite += m;
  });

  const alertes = [];
  resas.forEach(function (r) {
    const reste = n_(r.total) - paye_(encs, r.id);
    if (reste > 0 && (r.statut === 'En séjour' || (r.statut === 'Terminée' && r.depart_fait_le && dans(r.depart_fait_le.slice(0, 10))))) {
      alertes.push({ niveau: 'haut', texte: r.logement + ' — ' + r.client_nom + ' : reste ' + fmt_(reste) + ' FCFA à payer' + (r.statut === 'Terminée' ? ' (client parti)' : '') });
    }
    if (r.statut === 'Réservée' && r.arrivee < auj) alertes.push({ niveau: 'moyen', texte: r.logement + ' — ' + r.client_nom + ' : arrivée du ' + fr_(r.arrivee) + ' pas enregistrée' });
  });
  if (annules.length) alertes.push({ niveau: 'moyen', texte: annules.length + ' reçu(s) annulé(s) : ' + annules.join(', ') });
  menage.forEach(function (m) {
    if (m.constat !== 'Utilisé' || !dans(m.date)) return;
    const veille = ajouterJours_(m.date, -1);
    const couvert = resas.some(function (r) {
      return r.logement === m.logement && r.statut !== 'Réservée' && ((veille >= r.arrivee && veille < r.depart) || (m.date >= r.arrivee && m.date <= r.depart));
    });
    if (!couvert) alertes.push({ niveau: 'haut', texte: m.logement + ' trouvé utilisé le ' + fr_(m.date) + ' sans réservation' });
  });
  caisse.forEach(function (c) {
    if (c.type !== 'Clôture') return;
    if (dans(c.date) && n_(c.ecart) !== 0) alertes.push({ niveau: 'haut', texte: 'Écart de caisse le ' + fr_(c.date) + ' : ' + fmt_(c.ecart) + ' FCFA' + (c.commentaire ? ' (' + c.commentaire + ')' : '') });
    if (c.statut === 'À confirmer' && c.date < auj) alertes.push({ niveau: 'moyen', texte: 'Caisse du ' + fr_(c.date) + ' pas confirmée par une deuxième personne' });
  });
  deps.forEach(function (d) {
    if (d.statut === 'À contrôler') alertes.push({ niveau: 'moyen', texte: 'Dépense à contrôler : ' + d.categorie + ' — ' + fmt_(d.montant) + ' FCFA (' + d.id + ')' });
  });
  pannes.forEach(function (p) {
    if (p.statut === 'Ouverte' && p.urgence === 'Bloquante') alertes.push({ niveau: 'haut', texte: 'Panne bloquante ' + p.logement + ' : ' + p.description });
  });

  const recettes = encaisse + cautions;
  return {
    debut: debut, fin: fin, jours: jours, nbLogements: logs.length, nuits: nuits,
    occupation: logs.length ? nuits / (logs.length * jours) : 0,
    ca: Math.round(ca), prixMoyen: nuits ? Math.round(ca / nuits) : 0,
    encaisse: encaisse, cautions: cautions, recettes: recettes, depenses: depenses, benefice: recettes - depenses,
    taxeDue: Math.round(taxeDue), taxeReversee: taxeReversee,
    liste: liste, serie: serie,
    carte: logs.map(function (l) { return { code: l.code, cases: carte[l.code] }; }),
    parLogement: logs.map(function (l) {
      const p = parLog[l.code];
      return { code: p.code, type: p.type, nuits: p.nuits, taux: p.nuits / jours, ca: Math.round(p.ca), electricite: p.electricite,
        elecParNuit: p.nuits ? Math.round(p.electricite / p.nuits) : 0 };
    }),
    parCanal: Object.keys(parCanal).map(function (k) { return parCanal[k]; }).sort(function (a, b) { return b.nuits - a.nuits; }),
    parCategorie: Object.keys(parCat).map(function (k) { return { categorie: k, montant: parCat[k] }; }).sort(function (a, b) { return b.montant - a.montant; }),
    alertes: alertes
  };
}
function fmt_(n) { const v = Math.round(n_(n)); return (v < 0 ? '-' : '') + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

function texteRapport_(s) {
  const fr = function (d) { return d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4); };
  return 'Résidence Lauviah — du ' + fr(s.debut) + ' au ' + fr(s.fin) + '\n\n' +
    'Taux d\'occupation : ' + Math.round(s.occupation * 100) + ' % (' + s.nuits + ' nuits vendues)\n' +
    'Prix moyen par nuit : ' + fmt_(s.prixMoyen) + ' FCFA\n' +
    'Recettes encaissées : ' + fmt_(s.recettes) + ' FCFA\n' +
    'Dépenses : ' + fmt_(s.depenses) + ' FCFA\n' +
    'Bénéfice : ' + fmt_(s.benefice) + ' FCFA\n' +
    'Taxe de nuitée due : ' + fmt_(s.taxeDue) + ' FCFA (reversée : ' + fmt_(s.taxeReversee) + ' FCFA)\n\n' +
    'Alertes :\n' + (s.alertes.length ? s.alertes.map(function (a) { return '- ' + a.texte; }).join('\n') : '- Aucune');
}
function statistiques_(debut, fin) {
  if (!dateValide_(debut) || !dateValide_(fin) || fin < debut) throw new Error('Période invalide.');
  const jours = nbJours_(debut, fin) + 1;
  if (jours > 92) throw new Error('Période trop longue (92 jours au maximum).');
  const finExcl = ajouterJours_(fin, 1), auj = aujourdhui_();
  const dans = function (d) { return d >= debut && d <= fin; };
  const logs = lire_('Logements').filter(function (l) { return l.actif !== 'NON'; });
  const resas = lire_('Reservations').filter(function (r) { return r.statut !== 'Annulée'; });
  const encs = lire_('Encaissements');
  const deps = lire_('Depenses').filter(function (d) { return d.statut !== 'Annulée'; });
  const caisse = lire_('Caisse'), menage = lire_('Menage'), pannes = lire_('Pannes');
  const liste = [];
  for (let i = 0; i < jours; i++) liste.push(ajouterJours_(debut, i));

  let nuits = 0, ca = 0, taxeDue = 0;
  const parLog = {}, carte = {}, parCanal = {};
  logs.forEach(function (l) {
    parLog[l.code] = { code: l.code, type: l.type, nuits: 0, ca: 0, electricite: 0 };
    carte[l.code] = liste.map(function () { return ''; });
  });
  resas.forEach(function (r) {
    const nTot = n_(r.nuits) || nbJours_(r.arrivee, r.depart);
    const a = r.arrivee > debut ? r.arrivee : debut;
    const b = r.depart < finExcl ? r.depart : finExcl;
    const n = Math.max(0, nbJours_(a, b));
    if (!n || !nTot) return;
    const ht = (n_(r.total) - n_(r.taxe)) / nTot;
    nuits += n; ca += ht * n; taxeDue += n_(r.taxe) / nTot * n;
    if (parLog[r.logement]) { parLog[r.logement].nuits += n; parLog[r.logement].ca += ht * n; }
    const k = r.canal || 'Autre';
    if (!parCanal[k]) parCanal[k] = { canal: k, reservations: 0, nuits: 0 };
    parCanal[k].nuits += n;
    if (dans(r.arrivee)) parCanal[k].reservations++;
    if (carte[r.logement]) liste.forEach(function (j, i) {
      if (j >= r.arrivee && j < r.depart) carte[r.logement][i] = r.statut === 'Réservée' ? 'R' : 'O';
    });
  });

  const serie = liste.map(function () { return 0; });
  let encaisse = 0;
  const annules = [];
  encs.forEach(function (e) {
    if (!dans(e.date)) return;
    if (e.statut === 'Annulé') { annules.push(e.numero + ' (' + fmt_(e.montant) + ' FCFA)'); return; }
    if (OBJETS_PAIEMENT.indexOf(e.objet) < 0) return;
    encaisse += n_(e.montant);
    serie[nbJours_(debut, e.date)] += n_(e.montant);
  });
  let cautions = 0;
  resas.forEach(function (r) { if (r.depart_fait_le && dans(r.depart_fait_le.slice(0, 10))) cautions += n_(r.caution_retenue); });

  let depenses = 0, taxeReversee = 0;
  const parCat = {};
  deps.forEach(function (d) {
    if (!dans(d.date)) return;
    const m = n_(d.montant);
    depenses += m;
    parCat[d.categorie] = (parCat[d.categorie] || 0) + m;
    if (d.categorie === 'Taxe de nuitée reversée') taxeReversee += m;
    if (d.categorie === CATEGORIES[0] && parLog[d.logement]) parLog[d.logement].electricite += m;
  });

  const alertes = [];
  resas.forEach(function (r) {
    const reste = n_(r.total) - paye_(encs, r.id);
    if (reste > 0 && (r.statut === 'En séjour' || (r.statut === 'Terminée' && r.depart_fait_le && dans(r.depart_fait_le.slice(0, 10))))) {
      alertes.push({ niveau: 'haut', texte: r.logement + ' — ' + r.client_nom + ' : reste ' + fmt_(reste) + ' FCFA à payer' + (r.statut === 'Terminée' ? ' (client parti)' : '') });
    }
    if (r.statut === 'Réservée' && r.arrivee < auj) alertes.push({ niveau: 'moyen', texte: r.logement + ' — ' + r.client_nom + ' : arrivée du ' + fr_(r.arrivee) + ' pas enregistrée' });
  });
  if (annules.length) alertes.push({ niveau: 'moyen', texte: annules.length + ' reçu(s) annulé(s) : ' + annules.join(', ') });
  menage.forEach(function (m) {
    if (m.constat !== 'Utilisé' || !dans(m.date)) return;
    const veille = ajouterJours_(m.date, -1);
    const couvert = resas.some(function (r) {
      return r.logement === m.logement && r.statut !== 'Réservée' && ((veille >= r.arrivee && veille < r.depart) || (m.date >= r.arrivee && m.date <= r.depart));
    });
    if (!couvert) alertes.push({ niveau: 'haut', texte: m.logement + ' trouvé utilisé le ' + fr_(m.date) + ' sans réservation' });
  });
  caisse.forEach(function (c) {
    if (c.type !== 'Clôture') return;
    if (dans(c.date) && n_(c.ecart) !== 0) alertes.push({ niveau: 'haut', texte: 'Écart de caisse le ' + fr_(c.date) + ' : ' + fmt_(c.ecart) + ' FCFA' + (c.commentaire ? ' (' + c.commentaire + ')' : '') });
    if (c.statut === 'À confirmer' && c.date < auj) alertes.push({ niveau: 'moyen', texte: 'Caisse du ' + fr_(c.date) + ' pas confirmée par une deuxième personne' });
  });
  deps.forEach(function (d) {
    if (d.statut === 'À contrôler') alertes.push({ niveau: 'moyen', texte: 'Dépense à contrôler : ' + d.categorie + ' — ' + fmt_(d.montant) + ' FCFA (' + d.id + ')' });
  });
  pannes.forEach(function (p) {
    if (p.statut === 'Ouverte' && p.urgence === 'Bloquante') alertes.push({ niveau: 'haut', texte: 'Panne bloquante ' + p.logement + ' : ' + p.description });
  });

  const recettes = encaisse + cautions;
  return {
    debut: debut, fin: fin, jours: jours, nbLogements: logs.length, nuits: nuits,
    occupation: logs.length ? nuits / (logs.length * jours) : 0,
    ca: Math.round(ca), prixMoyen: nuits ? Math.round(ca / nuits) : 0,
    encaisse: encaisse, cautions: cautions, recettes: recettes, depenses: depenses, benefice: recettes - depenses,
    taxeDue: Math.round(taxeDue), taxeReversee: taxeReversee,
    liste: liste, serie: serie,
    carte: logs.map(function (l) { return { code: l.code, cases: carte[l.code] }; }),
    parLogement: logs.map(function (l) {
      const p = parLog[l.code];
      return { code: p.code, type: p.type, nuits: p.nuits, taux: p.nuits / jours, ca: Math.round(p.ca), electricite: p.electricite,
        elecParNuit: p.nuits ? Math.round(p.electricite / p.nuits) : 0 };
    }),
    parCanal: Object.keys(parCanal).map(function (k) { return parCanal[k]; }).sort(function (a, b) { return b.nuits - a.nuits; }),
    parCategorie: Object.keys(parCat).map(function (k) { return { categorie: k, montant: parCat[k] }; }).sort(function (a, b) { return b.montant - a.montant; }),
    alertes: alertes
  };
}
function periode_(code, auj) {
  if (code === '7j') return [ajouterJours_(auj, -6), auj];
  if (code === '30j') return [ajouterJours_(auj, -29), auj];
  if (code === 'mois_precedent') { const f = ajouterJours_(auj.slice(0, 8) + '01', -1); return [f.slice(0, 8) + '01', f]; }
  return [auj.slice(0, 8) + '01', auj];
}
  function aujourdhui_(){ return D.aujourdhui; }
  function lire_(nom){ return ({Logements: D.logements, Reservations: D.reservations, Encaissements: D.encaissements, Depenses: D.depenses, Caisse: D.caisse, Menage: D.menage, Pannes: D.pannes})[nom] || []; }
  function paye_(encs, id){ const r = D.reservations.find(x => x.id === id); return r ? n_(r.paye) : 0; }
  return function(code, donnees){
    D = donnees;
    const p = periode_(code, D.aujourdhui), s = statistiques_(p[0], p[1]);
    const pf = ajouterJours_(p[0], -1), pd = ajouterJours_(pf, -(s.jours - 1)), prec = statistiques_(pd, pf);
    s.precedent = {debut: pd, fin: pf, occupation: prec.occupation, recettes: prec.recettes, benefice: prec.benefice};
    return s;
  };
})();
function vBord(m){
  const pills = `<div class="pilules">${PERIODES.map(p => `<button data-act="periode" data-id="${p[0]}" class="${ETAT.periode === p[0] ? 'on' : ''}">${p[1]}</button>`).join('')}</div>`;
  try {
    const s = BORD(ETAT.periode, ETAT.D);
    m.innerHTML = rendreBord(s, pills); compteurs(); animerBarres();
    requestAnimationFrame(() => requestAnimationFrame(() => { const c = $('#anneau-p'); if (c){ c.style.strokeDashoffset = c.dataset.cible; c.closest('svg').classList.add('plein'); } }));
  } catch(e){ m.innerHTML = entete('Tableau de bord', '', pills) + `<div class="carte"><div class="msg err">${esc(e.message)}</div></div>`; }
}

function variation(a, b, enPoints){
  if (enPoints){ const d = Math.round((a - b) * 100); return d === 0 ? '<span class="discret">stable</span>' : `<span class="${d > 0 ? 'hausse' : 'baisse'}">${d > 0 ? '+' : ''}${d} pts</span>`; }
  if (!b) return '';
  const d = Math.round((a - b) / Math.abs(b) * 100); return d === 0 ? '<span class="discret">stable</span>' : `<span class="${d > 0 ? 'hausse' : 'baisse'}">${d > 0 ? '+' : ''}${d} %</span>`;
}

function courbe(serie, liste){
  const W = 600, H = 170, max = Math.max(1, ...serie), n = serie.length;
  const x = i => n === 1 ? W / 2 : i * W / (n - 1), y = v => H - 12 - v / max * (H - 30);
  const pts = serie.map((v, i) => [x(i), y(v)]);
  const ligne = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const im = serie.indexOf(max), pm = pts[Math.max(0, im)] || [0, 0];
  return `<div style="position:relative"><svg class="courbe" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" role="img" aria-label="Recettes jour par jour, maximum ${fcfa(max)}">
    <defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--or)" stop-opacity=".45"/><stop offset="1" stop-color="var(--or)" stop-opacity="0"/></linearGradient></defs>
    ${[0.25,0.5,0.75].map(k => `<line x1="0" x2="${W}" y1="${(H - 12 - k * (H - 30)).toFixed(1)}" y2="${(H - 12 - k * (H - 30)).toFixed(1)}" stroke="var(--bord)" stroke-width="1"/>`).join('')}
    <clipPath id="cv"><rect class="rideau" x="0" y="0" width="${W}" height="${H}"/></clipPath><g clip-path="url(#cv)"><path d="${ligne} L${W} ${H} L0 ${H} Z" fill="url(#gr)"/><path d="${ligne}" fill="none" stroke="var(--or)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g></svg>
    ${im >= 0 && max > 1 ? `<span class="pic-point" style="left:${(pm[0] / W * 100).toFixed(2)}%;top:${pm[1].toFixed(1)}px" title="Meilleur jour : ${dateFr(liste[im])}, ${fcfa(max)}"></span>` : ''}</div>
    <div class="ligne" style="justify-content:space-between" ><span class="discret">${dateFr(liste[0])}</span><span class="discret">meilleur jour : ${im >= 0 && max > 1 ? dateFr(liste[im]) + ', ' : ''}${fcfa(max)}</span><span class="discret">${dateFr(liste[liste.length - 1])}</span></div>`;
}

function carteChaleur(s){
  const n = s.liste.length;
  let h = `<div class="defile"><div class="heat" style="grid-template-columns:44px repeat(${n}, minmax(10px,1fr));min-width:${Math.max(300, n * 14 + 50)}px">`;
  h += '<span></span>' + s.liste.map((j, i) => `<span class="t" style="text-align:center">${i % 5 === 0 || i === n - 1 ? j.slice(8) : ''}</span>`).join('');
  s.carte.forEach(c => { h += `<span class="t">${esc(c.code)}</span>` + c.cases.map((v, i) => `<span class="c ${v}" style="--i:${i}" title="${esc(c.code)} ${dateFr(s.liste[i])}"></span>`).join(''); });
  return h + `</div></div><div class="ligne" style="margin-top:10px"><span class="discret"><span class="badge or">■</span> occupé</span><span class="discret"><span class="badge">□</span> réservé</span></div>`;
}

function texteResume(s){
  return 'Résidence Lauviah — du ' + dateFr(s.debut) + ' au ' + dateFr(s.fin) + '\n\nTaux d\'occupation : ' + Math.round(s.occupation * 100) + ' % (' + s.nuits + ' nuits)\nPrix moyen par nuit : ' + fcfa(s.prixMoyen) +
    '\nRecettes encaissées : ' + fcfa(s.recettes) + '\nDépenses : ' + fcfa(s.depenses) + '\nBénéfice : ' + fcfa(s.benefice) + '\nTaxe de nuitée due : ' + fcfa(s.taxeDue) +
    '\n\nAlertes :\n' + (s.alertes.length ? s.alertes.map(a => '- ' + a.texte).join('\n') : '- Aucune');
}

function rendreBord(s, pills){
  const pct = Math.round(s.occupation * 100), R = 52, C = 2 * Math.PI * R, P = s.precedent || {};
  const maxL = Math.max(1, ...s.parLogement.map(p => p.ca)), maxC = Math.max(1, ...s.parCanal.map(c => c.nuits)), maxD = Math.max(1, ...s.parCategorie.map(c => c.montant));
  let h = entete('Tableau de bord', 'Du ' + dateFr(s.debut) + ' au ' + dateFr(s.fin), pills + `<a class="btn" target="_blank" rel="noopener" href="${esc('https://wa.me/?text=' + encodeURIComponent(texteResume(s)))}"><i class="ti ti-brand-whatsapp"></i>Résumé</a>`);
  h += `<div class="deux-col"><div class="carte" style="display:flex;align-items:center;gap:20px">
      <svg class="anneau" width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="Taux d'occupation ${pct} %"><defs><linearGradient id="ag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--or2)"/><stop offset="1" stop-color="var(--t-ocre)"/></linearGradient><filter id="af" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter></defs><circle cx="66" cy="66" r="${R}" fill="none" stroke="var(--carte2)" stroke-width="13"/><circle class="halo" cx="66" cy="66" r="${R}" fill="none" stroke="url(#ag)" stroke-width="13" filter="url(#af)" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - Math.min(1, s.occupation))).toFixed(1)}" transform="rotate(-90 66 66)"/>
      <circle id="anneau-p" class="p" cx="66" cy="66" r="${R}" fill="none" stroke="url(#ag)" stroke-width="13" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-cible="${(C * (1 - Math.min(1, s.occupation))).toFixed(1)}" transform="rotate(-90 66 66)"/>
      <text x="66" y="72" text-anchor="middle" fill="var(--texte)" font-size="26" font-weight="600">${pct} %</text></svg>
      <div><div class="discret">Taux d'occupation</div><div class="val" data-compte="${s.nuits}" data-format="nb">${nbFr(s.nuits)}</div><div class="discret">nuits vendues sur ${s.nbLogements * s.jours}</div><div style="margin-top:6px">${variation(s.occupation, P.occupation || 0, true)} <span class="discret">vs période précédente</span></div></div></div>
    <div class="carte"><h3>Alertes (${s.alertes.length})</h3>${s.alertes.length ? s.alertes.slice(0, 8).map(a => `<div class="alerte ${a.niveau}"><i class="ti ${a.niveau === 'haut' ? 'ti-alert-triangle' : 'ti-info-circle'}" aria-hidden="true"></i><span>${esc(a.texte)}</span></div>`).join('') + (s.alertes.length > 8 ? `<div class="discret">et ${s.alertes.length - 8} autre(s)…</div>` : '') : '<p class="discret" style="margin:0"><i class="ti ti-circle-check" style="color:var(--vert)"></i> Aucune alerte.</p>'}</div></div>`;
  h += `<div class="kpis">${kpi('Recettes encaissées', s.recettes, 'fcfa', P.recettes ? variation(s.recettes, P.recettes) + ' <span class="discret">vs période précédente</span>' : '', 'ti-trending-up')}${kpi('Dépenses', s.depenses, 'fcfa', '', 'ti-wallet')}${kpi('Bénéfice', s.benefice, 'fcfa', variation(s.benefice, P.benefice || 0), 'ti-coins', s.benefice < 0 ? 'baisse' : '')}${kpi('Prix moyen par nuit', s.prixMoyen, 'fcfa', 'hors taxe', 'ti-moon')}</div>`;
  h += `<div class="kpis">${kpi('Taxe de nuitée due', s.taxeDue, 'fcfa', 'reversée : ' + fcfa(s.taxeReversee), 'ti-building-bank')}${kpi('Cautions retenues', s.cautions, 'fcfa', '', 'ti-shield')}${kpi('Chiffre d\'affaires des nuits', s.ca, 'fcfa', 'nuits vendues × prix', 'ti-receipt')}${kpi('Logements', s.nbLogements, 'nb', s.jours + ' jours analysés', 'ti-building')}</div>`;
  h += `<div class="carte"><h3>Recettes jour par jour</h3>${courbe(s.serie, s.liste)}</div>`;
  h += `<div class="carte"><h3>Occupation des logements</h3>${carteChaleur(s)}</div>`;
  h += `<div class="deux-col"><div class="carte"><h3>Par logement</h3><div class="defile"><table class="tableau serre"><tr><th>Logement</th><th>Nuits</th><th>Taux</th><th class="montant">Recettes</th><th class="montant">Élec./nuit</th></tr>${s.parLogement.map(p => `<tr><td>${esc(p.code)}</td><td>${p.nuits}</td><td>${Math.round(p.taux * 100)} %</td><td class="montant">${fcfa(p.ca)}</td><td class="montant">${p.elecParNuit ? fcfa(p.elecParNuit) : '—'}</td></tr>`).join('')}</table></div></div>
    <div class="carte"><h3>D'où viennent les clients</h3>${s.parCanal.length ? '<div class="barres t-bleu">' + s.parCanal.map(c => barre(c.canal, c.nuits, maxC, c.nuits + ' nuits')).join('') + '</div>' : '<p class="discret">Pas encore de données.</p>'}
    <h3 style="margin-top:16px">Dépenses par catégorie</h3>${s.parCategorie.length ? '<div class="barres t-bordeaux">' + s.parCategorie.map(c => barre(c.categorie, c.montant, maxD)).join('') + '</div>' : '<p class="discret">Aucune dépense.</p>'}</div></div>`;
  return h;
}

function vueMoi(){
  const u = ETAT.D.utilisateur;
  modal(`<div class="moi" style="margin-bottom:16px;gap:14px">${avatar(u, 'grand')}<div><b style="font-size:17px">${esc(u.nom)}</b><div class="discret">${esc(u.login)} · ${esc(POSTES[u.role] || u.role)}</div>
      <div class="ligne" style="margin-top:8px"><button class="btn petit" data-act="photoMoi"><i class="ti ti-camera"></i>${u.photo ? 'Changer ma photo' : 'Ajouter ma photo'}</button>${u.photo ? '<button class="btn fantome petit" data-act="retirerPhoto">Retirer</button>' : ''}</div></div></div>
    <label>Thème</label>${choixTheme()}
    <div class="ligne" style="margin-top:16px">${estInstallee() ? '' : '<button class="btn" data-act="installer"><i class="ti ti-download"></i>Installer l\'application</button>'}<a class="btn fantome" href="notice.html" target="_blank" rel="noopener"><i class="ti ti-book"></i>Notice d'utilisation</a></div>
    <div class="ligne" style="margin-top:10px"><button class="btn" data-act="mdp"><i class="ti ti-key"></i>Changer mon code</button><button class="btn rouge" data-act="deco"><i class="ti ti-logout"></i>Déconnexion</button></div>`);
}

/* Photo de profil : recadrée en carré et réduite sur l'appareil avant l'envoi (≈ 10 Ko). */
function reduireImage(fichier, T){
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier), img = new Image();
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = T;
      c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, T, T);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Cette image ne peut pas être lue. Essayez une photo JPEG ou PNG.')); };
    img.src = url;
  });
}
function choisirPhoto(login){
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    try { const d = await reduireImage(f, 192); await envoyerPhoto(login, d); }
    catch(e){ alerte(e.message); }
  };
  inp.click();
}
async function envoyerPhoto(login, image){
  const moi = !login || login === ETAT.D.utilisateur.login;
  await appel('changerPhoto', ETAT.jeton, login || '', image);
  fermer(); ETAT.frais = false; cadreAvatar();
  if (ETAT.page === 'comptes'){ delete ETAT.cache.comptes; afficher(true); } else afficher(true);
  succes(moi ? (image ? 'Votre photo est enregistrée.' : 'Photo retirée.') : 'Photo enregistrée.');
}

/* ───── Installation de l'application ───── */
function estInstallee(){ return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ETAT.install = e; });
window.addEventListener('appinstalled', () => { ETAT.install = null; });
function installerApp(){
  if (ETAT.install){ ETAT.install.prompt(); ETAT.install.userChoice.finally(() => { ETAT.install = null; }); return; }
  const ios = /iPhone|iPad/i.test(navigator.userAgent);
  modal(`<h2>Installer l'application</h2>
    ${ios ? '<p>Sur iPhone : touchez <b>Partager</b> (le carré avec une flèche) puis <b>Sur l\'écran d\'accueil</b>.</p>' :
    `<p><b>Sur Android (Chrome)</b> : menu <b>⋮</b> en haut à droite, puis <b>Installer l'application</b> (ou <b>Ajouter à l'écran d'accueil</b>).</p>
    <p><b>Sur ordinateur (Chrome ou Edge)</b> : cliquez sur l'icône <b>Installer</b> à droite de la barre d'adresse, ou menu <b>⋮</b> → <b>Enregistrer et partager</b> → <b>Installer la page en tant qu'application</b>.</p>`}
    <p class="discret">L'application garde le logo Lauviah et s'ouvre dans sa propre fenêtre.</p>
    <div class="ligne droite"><button class="btn or" data-act="fermer">J'ai compris</button></div>`);
}
/* ───── Photos de la résidence (à montrer ou envoyer aux clients) ───── */
function vPhotos(m){
  const cats = ['Résidence', 'Chambre-salon', 'Studio'];
  m.innerHTML = entete('Photos', 'Touchez une photo pour l\'agrandir et l\'envoyer à un client') + cats.map(c => `<div class="carte"><h3>${c === 'Résidence' ? 'La résidence' : c === 'Studio' ? 'Les studios' : 'Les chambres-salons'}</h3><div class="galerie">${PHOTOS.filter(p => p.c === c).map(p => `<button data-act="voirPhoto" data-id="${p.f}"><img loading="lazy" src="${photoUrl(p.f, true)}" alt="${esc(p.t)}"><span>${esc(p.t)}</span></button>`).join('')}</div></div>`).join('');
}
function voirPhoto(f){
  const i = Math.max(0, PHOTOS.findIndex(p => p.f === f)), p = PHOTOS[i];
  const prec = PHOTOS[(i - 1 + PHOTOS.length) % PHOTOS.length].f, suiv = PHOTOS[(i + 1) % PHOTOS.length].f;
  modal(`<div class="visionneuse"><img src="${photoUrl(p.f)}" alt="${esc(p.t)}"><button class="nav g" data-act="voirPhoto" data-id="${prec}" aria-label="Photo précédente"><i class="ti ti-chevron-left"></i></button><button class="nav d" data-act="voirPhoto" data-id="${suiv}" aria-label="Photo suivante"><i class="ti ti-chevron-right"></i></button></div>
    <div class="ligne" style="justify-content:space-between;margin-top:12px"><b>${esc(p.t)}</b><div class="ligne"><button class="btn or" data-act="partagerPhoto" data-id="${p.f}"><i class="ti ti-share"></i>Envoyer</button><button class="btn fantome" data-act="fermer">Fermer</button></div></div>`);
}
async function partagerPhoto(f){
  const p = PHOTOS.find(x => x.f === f) || PHOTOS[0];
  try {
    const b = await (await fetch(photoUrl(p.f))).blob();
    const fichier = new File([b], 'Lauviah-' + p.f + '.webp', {type: b.type || 'image/webp'});
    const texte = 'Résidence Lauviah — ' + p.t + '\n' + (ETAT.D.params.adresse || 'Akpakpa Sènandé, Cotonou') + (ETAT.D.params.telephone_residence ? ' · ' + ETAT.D.params.telephone_residence : '');
    if (navigator.canShare && navigator.canShare({files: [fichier]})) { await navigator.share({files: [fichier], text: texte}); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fichier.name; a.click();
    succes('Photo téléchargée : vous pouvez l\'envoyer sur WhatsApp.');
  } catch(e){ if (e && e.name !== 'AbortError') alerte('Envoi impossible : ' + e.message); }
}
/* ───── Équipe : comptes et historique des connexions (administrateur et propriétaire) ───── */
const ETATS_COMPTE = c => c.actif === 'BLOQUÉ' ? '<span class="badge rouge">Bloqué : donner un nouveau code</span>' : c.actif === 'NON' ? '<span class="badge rouge">Désactivé</span>' : c.doit_changer === 'OUI' ? '<span class="badge or">Code provisoire</span>' : '<span class="badge vert">Actif</span>';
function ongletsEquipe(o){ return `<div class="pilules"><button data-act="ongletEquipe" data-id="comptes" class="${o === 'comptes' ? 'on' : ''}">Comptes</button><button data-act="ongletEquipe" data-id="connexions" class="${o === 'connexions' ? 'on' : ''}">Connexions</button></div>`; }
async function vComptes(m){
  const o = ETAT.ongletEquipe || 'comptes';
  const tete = () => entete('Équipe', o === 'comptes' ? 'Qui a accès à l\'application' : 'Qui s\'est connecté, quand et depuis quel appareil', ongletsEquipe(o) + (o === 'comptes' ? '<button class="btn or" data-act="nouveauCompte"><i class="ti ti-user-plus"></i>Nouveau compte</button>' : ''));
  const rendre = () => { if (ETAT.page !== 'comptes' || (ETAT.ongletEquipe || 'comptes') !== o) return; m.innerHTML = tete() + (o === 'comptes' ? rendreComptes(ETAT.cache.comptes) : rendreConnexions(ETAT.cache.connexions)); };
  if (ETAT.cache[o]) rendre(); else m.innerHTML = tete() + '<div class="carte"><p class="discret" style="margin:0">Chargement…</p></div>';
  try {
    const [L, C] = await Promise.all([appel(o === 'comptes' ? 'listerComptes' : 'listerConnexions', ETAT.jeton), o === 'connexions' && !ETAT.cache.comptes ? appel('listerComptes', ETAT.jeton) : Promise.resolve(null)]);
    ETAT.cache[o] = L; if (C) ETAT.cache.comptes = C; rendre();
  } catch(e){ if (!ETAT.cache[o]) m.innerHTML = tete() + `<div class="carte"><div class="msg err">${esc(e.message)}</div></div>`; }
}
function rendreComptes(L){
  const moi = ETAT.D.utilisateur;
  const tri = L.slice().sort((a, b) => (a.actif === 'NON') - (b.actif === 'NON') || Object.keys(POSTES).indexOf(a.role) - Object.keys(POSTES).indexOf(b.role));
  return `<div class="equipe">${tri.map(c => `<div class="membre ${c.actif === 'NON' ? 'inactif' : ''}"><div class="haut">${avatar(c, 'moyen')}<div style="min-width:0"><b>${esc(c.nom)}</b>${c.login === moi.login ? ' <span class="discret">(vous)</span>' : ''}<div class="discret">${esc(c.login)} · ${esc(POSTES[c.role] || c.role)}</div><div style="margin-top:4px">${ETATS_COMPTE(c)}</div></div></div>
    <div class="discret">${c.derniere_connexion ? 'Dernière connexion : ' + dateFr(c.derniere_connexion) + ' à ' + esc(c.derniere_connexion.slice(11)) : 'Jamais connecté'}</div>
    <div class="ligne"><button class="btn petit" data-act="modifierCompte" data-id="${esc(c.login)}"><i class="ti ti-pencil"></i>Modifier</button><button class="btn petit" data-act="photoCompte" data-id="${esc(c.login)}"><i class="ti ti-camera"></i>Photo</button>${c.login === moi.login ? '' : `<button class="btn petit" data-act="reset" data-id="${esc(c.login)}"><i class="ti ti-key"></i>Nouveau code</button><button class="btn rouge petit" data-act="supprimerCompte" data-id="${esc(c.login)}" aria-label="Supprimer le compte"><i class="ti ti-trash"></i></button>`}</div></div>`).join('')}</div>
    <div class="carte" style="margin-top:14px"><p class="discret" style="margin:0">Nouvel employé : créez son compte, puis donnez-lui le code provisoire. Il choisit son propre code à 4 chiffres à la première connexion. S'il quitte la résidence, supprimez son compte : son historique est conservé.</p>
      <div class="ligne" style="margin-top:10px"><button class="btn petit fantome" data-act="actualiser"><i class="ti ti-refresh"></i>Relire la feuille Google</button><span class="discret">à utiliser seulement si quelqu'un a modifié la feuille à la main</span></div></div>`;
}
function rendreConnexions(L){
  const comptes = ETAT.cache.comptes || [];
  if (!L.length) return '<div class="carte"><p class="discret" style="margin:0">Aucune connexion enregistrée pour le moment.</p></div>';
  return `<div class="carte"><div class="defile"><table class="tableau"><tr><th>Date</th><th>Personne</th><th>Appareil</th><th>Résultat</th></tr>${L.map(x => { const c = comptes.find(k => k.login === x.login) || {nom: x.nom || x.login}; return `<tr><td style="white-space:nowrap">${dateFr(x.date)}<div class="discret">${esc(x.heure)}</div></td><td><div class="moi">${avatar(c)}<div>${esc(c.nom || x.nom)}<div class="discret">${esc(x.login)}</div></div></div></td><td>${esc(x.appareil)}</td><td>${x.resultat === 'Réussie' ? '<span class="badge vert">Réussie</span>' : `<span class="badge rouge">${esc(x.resultat)}</span>`}</td></tr>`; }).join('')}</table></div></div>`;
}
function optionsPostes(choisi){
  return Object.keys(POSTES).map(r => `<option value="${r}"${r === choisi ? ' selected' : ''}>${POSTES[r]}</option>`).join('');
}
const sansAccent = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function formNouveauCompte(){
  modal(`<h2>Nouveau compte</h2><div id="m"></div>
    <label for="n-nom">Nom complet</label><input id="n-nom" placeholder="ex. : Aïcha Dossou">
    <div class="deux"><div><label for="n-log">Identifiant de connexion</label><input id="n-log" autocapitalize="off" spellcheck="false" placeholder="ex. : aicha"></div>
    <div><label for="n-role">Poste</label><select id="n-role">${optionsPostes('receptionniste')}</select></div></div>
    <p class="discret">Un code provisoire à 4 chiffres sera créé et affiché une seule fois.</p>
    <div class="ligne droite"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="n-ok">Créer le compte</button></div>`);
  let touche = false;
  $('#n-log').oninput = () => { touche = true; };
  $('#n-nom').oninput = () => { if (!touche) $('#n-log').value = sansAccent($('#n-nom').value.trim().split(/\s+/)[0]).replace(/[^a-z0-9]/g, '').slice(0, 20); };
  $('#n-ok').onclick = async () => {
    $('#n-ok').disabled = true;
    try { const r = await appel('creerCompte', ETAT.jeton, {nom: $('#n-nom').value, login: $('#n-log').value, role: $('#n-role').value}); delete ETAT.cache.comptes; afficherMdp(r.login, r.mdp, $('#n-nom').value, true); afficher(true); }
    catch(e){ message('#m', e.message, 'err'); $('#n-ok').disabled = false; }
  };
}
function afficherMdp(login, mdp, nom, nouveau){
  const lien = location.origin + location.pathname.replace(/index\.html$/, '');
  const texte = 'Bonjour ' + prenom(nom || login) + ', voici ton accès à l\'application de la Résidence Lauviah :\n' + lien + '\nIdentifiant : ' + login + '\nCode provisoire : ' + mdp + '\nÀ la première connexion, tu choisiras ton propre code à 4 chiffres. Garde-le secret.';
  modal(`<h2>${nouveau ? 'Compte créé' : 'Nouveau code provisoire'}</h2><p>Identifiant : <b>${esc(login)}</b></p><div class="mdp-affiche">${esc(mdp)}</div>
    <p class="discret">Il ne sera plus affiché. Donnez-le en main propre ou par message privé. La personne choisira son propre code à la connexion.</p>
    <div class="ligne droite"><button class="btn" id="cp"><i class="ti ti-copy"></i>Copier</button><a class="btn" target="_blank" rel="noopener" href="${esc('https://wa.me/?text=' + encodeURIComponent(texte))}"><i class="ti ti-brand-whatsapp"></i>WhatsApp</a><button class="btn or" data-act="fermer">J'ai noté</button></div>`, false);
  $('#cp').onclick = () => { navigator.clipboard.writeText(texte).then(() => { $('#cp').innerHTML = '<i class="ti ti-check"></i>Copié'; }).catch(() => {}); };
}
function formModifierCompte(login){
  const c = (ETAT.cache.comptes || []).find(x => x.login === login); if (!c) return;
  const moi = c.login === ETAT.D.utilisateur.login;
  modal(`<h2>Modifier « ${esc(c.login)} »</h2><div id="m"></div><label for="c-nom">Nom complet</label><input id="c-nom" value="${esc(c.nom)}">
    <div class="deux"><div><label for="c-role">Poste</label><select id="c-role"${moi ? ' disabled' : ''}>${optionsPostes(c.role)}</select></div>
    <div><label for="c-act">État</label><select id="c-act"${moi ? ' disabled' : ''}><option value="OUI">Actif</option><option value="NON"${c.actif === 'NON' ? ' selected' : ''}>Désactivé (temporairement)</option></select></div></div>
    <div class="ligne droite" style="margin-top:16px"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="c-ok">Enregistrer</button></div>`);
  $('#c-ok').onclick = async () => {
    try { await appel('modifierCompte', ETAT.jeton, {login: c.login, nom: $('#c-nom').value, role: $('#c-role').value, actif: $('#c-act').value}); delete ETAT.cache.comptes; fermer(); if (moi) await rafraichir().catch(() => {}); afficher(true); succes('Compte modifié.'); }
    catch(e){ message('#m', e.message, 'err'); }
  };
}
function resetMdp(login){
  const c = (ETAT.cache.comptes || []).find(x => x.login === login) || {nom: login};
  modal(`<h2>Nouveau code pour ${esc(c.nom)} ?</h2><div id="m"></div><p>Un code provisoire sera créé (cela débloque aussi le compte). L'ancien code ne marchera plus, la personne est déconnectée partout et choisira un nouveau code à sa prochaine connexion.</p>
    <div class="ligne droite"><button class="btn fantome" data-act="fermer">Fermer</button><button class="btn or" id="r-ok">Créer</button></div>`);
  $('#r-ok').onclick = async () => { try { const mdp = await appel('reinitialiserMotDePasse', ETAT.jeton, login); delete ETAT.cache.comptes; afficherMdp(login, mdp, c.nom, false); afficher(true); } catch(e){ message('#m', e.message, 'err'); } };
}
function supprimerCompte(login){
  const c = (ETAT.cache.comptes || []).find(x => x.login === login) || {nom: login};
  modal(`<h2>Supprimer le compte de ${esc(c.nom)} ?</h2><div id="m"></div><p>La personne ne pourra plus se connecter. Ce qu'elle a enregistré (réservations, reçus, caisse…) reste dans l'historique.</p>
    <div class="ligne droite"><button class="btn fantome" data-act="fermer">Annuler</button><button class="btn rouge" id="s-ok"><i class="ti ti-trash"></i>Supprimer</button></div>`);
  $('#s-ok').onclick = async () => { try { await appel('supprimerCompte', ETAT.jeton, login); delete ETAT.cache.comptes; fermer(); afficher(true); succes('Compte supprimé.'); } catch(e){ message('#m', e.message, 'err'); } };
}
/* ───── Démarrage ───── */
appliquerTheme(lireStock('lauviah_theme') || 'noir');
ETAT.jeton = lireStock('lauviah_jeton');
if (ETAT.jeton) demarrer(false); else vueConnexion();
if ('serviceWorker' in navigator && location.protocol === 'https:'){
  let deja = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (deja && !$('#modal')) location.reload(); deja = true; });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
