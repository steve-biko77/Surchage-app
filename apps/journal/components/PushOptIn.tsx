"use client";

// Activation des notifications push sur l'appareil.
//
// Contrainte à connaître : sur iPhone, le Web Push n'existe QUE si l'app a
// été ajoutée à l'écran d'accueil (iOS 16.4+). Dans Safari en onglet normal,
// `PushManager` est absent — d'où le message dédié plutôt qu'un bouton qui
// échouerait sans explication.

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, BellRing, Check, Loader2, Share } from "lucide-react";

type Etat =
  | "chargement"
  | "non-supporte"
  | "ios-a-installer"
  | "refuse"
  | "inactif"
  | "actif";

function estIOS(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function estInstallee(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** base64url -> Uint8Array, format attendu par applicationServerKey. */
function cleVersOctets(base64url: string): Uint8Array {
  const bourrage = "=".repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + bourrage).replace(/-/g, "+").replace(/_/g, "/");
  const brut = atob(base64);
  const octets = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  return octets;
}

function libelleAppareil(): string {
  const ua = navigator.userAgent;
  if (/iphone/i.test(ua)) return "iPhone";
  if (/ipad/i.test(ua)) return "iPad";
  if (/android/i.test(ua)) return "Android";
  if (/mac/i.test(ua)) return "Mac";
  if (/windows/i.test(ua)) return "Windows";
  return "Appareil";
}

/**
 * Declare l'abonnement au serveur. Idempotent : l'endpoint est unique en base,
 * un renvoi met simplement la ligne a jour. Retourne le nombre d'appareils
 * reellement enregistres, ou null si le serveur n'a pas pris.
 */
async function declarerAuServeur(sub: PushSubscription): Promise<number | null> {
  const brut = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  try {
    const r = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...brut, libelle: libelleAppareil() }),
    });
    if (!r.ok) return null;
    const j = await r.json().catch(() => ({}));
    return typeof j.total === "number" ? j.total : 1;
  } catch {
    return null;
  }
}

export default function PushOptIn() {
  const [etat, setEtat] = useState<Etat>("chargement");
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [appareils, setAppareils] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!("serviceWorker" in navigator) || !("Notification" in window)) {
      setEtat("non-supporte");
      return;
    }
    // Sur iOS hors écran d'accueil, PushManager n'existe pas du tout.
    if (!("PushManager" in window)) {
      setEtat(estIOS() && !estInstallee() ? "ios-a-installer" : "non-supporte");
      return;
    }
    if (Notification.permission === "denied") {
      setEtat("refuse");
      return;
    }

    // Un abonnement present dans le navigateur ne prouve PAS que le serveur
    // le connait : une tentative precedente a pu s'abonner a FCM puis echouer
    // a l'enregistrer. On le redeclare donc a chaque chargement, et c'est la
    // reponse du serveur qui decide de l'etat affiche.
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (!sub) {
          setEtat("inactif");
          return;
        }
        const total = await declarerAuServeur(sub);
        if (total == null) {
          setEtat("inactif");
          setMessage("Cet appareil n'est pas enregistre cote serveur — appuie sur Activer.");
          return;
        }
        setAppareils(total);
        setEtat("actif");
      })
      .catch(() => setEtat("non-supporte"));
  }, []);

  const activer = useCallback(async () => {
    setOccupe(true);
    setMessage(null);
    // Chaque etape rapporte son propre echec. Un catch unique affichait
    // "Impossible d'activer" sans dire laquelle avait lache, ce qui rendait
    // tout diagnostic a distance impossible.
    let etape = "demarrage";
    try {
      etape = "autorisation";
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setEtat(permission === "denied" ? "refuse" : "inactif");
        if (permission === "default") {
          setMessage("Autorisation non accordee — reessaie et choisis « Autoriser ».");
        }
        return;
      }

      etape = "cle serveur";
      const rep = await fetch("/api/push/cle");
      if (!rep.ok) {
        setMessage(`Cle serveur indisponible (HTTP ${rep.status}).`);
        return;
      }
      const { cle } = await rep.json();
      if (typeof cle !== "string" || cle.length < 80) {
        setMessage("La cle publique recue par le serveur est invalide.");
        return;
      }

      etape = "service worker";
      await navigator.serviceWorker.register("/sw.js");
      // On prend l'enregistrement ACTIF : celui que `register` renvoie peut
      // etre encore en cours d'installation, et son pushManager echoue alors.
      const reg = await navigator.serviceWorker.ready;

      etape = "abonnement";
      // Un abonnement residuel cree avec une autre cle VAPID fait echouer
      // `subscribe` avec InvalidStateError : on le retire d'abord. On previent
      // aussi le serveur, sinon sa ligne reste en base en orphelin et recevra
      // des envois qui n'aboutiront jamais.
      const existant = await reg.pushManager.getSubscription();
      if (existant) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existant.endpoint }),
        }).catch(() => {});
        await existant.unsubscribe().catch(() => {});
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: cleVersOctets(cle) as BufferSource,
      });

      etape = "enregistrement";
      const total = await declarerAuServeur(sub);
      if (total == null) {
        setMessage("Le serveur n'a pas enregistre cet appareil. Reessaie.");
        return;
      }

      setAppareils(total);
      setEtat("actif");
      setMessage("Notifications activees sur cet appareil.");
    } catch (e) {
      const err = e as { name?: string; message?: string };
      setMessage(
        `Echec a l'etape « ${etape} » : ${err.name || "Erreur"} — ${err.message || "sans detail"}`
      );
    } finally {
      setOccupe(false);
    }
  }, []);

  const desactiver = useCallback(async () => {
    setOccupe(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setEtat("inactif");
      setMessage(null);
    } finally {
      setOccupe(false);
    }
  }, []);

  const tester = useCallback(async () => {
    setOccupe(true);
    setMessage(null);
    try {
      const r = await fetch("/api/push/test", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (r.ok && typeof j.envoyes === "number") {
        setAppareils(typeof j.abonnements === "number" ? j.abonnements : Math.max(0, j.envoyes));
        if (j.envoyes > 0) {
          const echecs = (j.erreurs ?? 0) + (j.perimes ?? 0);
          setMessage(`Test accepté par le service push pour ${j.envoyes}/${j.abonnements ?? j.envoyes} appareil${(j.abonnements ?? j.envoyes) > 1 ? "s" : ""}${echecs ? ` · ${echecs} envoi${echecs > 1 ? "s" : ""} à vérifier` : ""}. Vérifie aussi le centre de notifications.`);
        } else {
          if (j.perimes > 0) {
            setEtat("inactif");
            setMessage("L'abonnement de cet appareil a expiré. Réactive les notifications pour en créer un nouveau.");
          } else {
            setMessage(`Aucune livraison confirmée par le service push${j.erreurs ? ` (${j.erreurs} erreur${j.erreurs > 1 ? "s" : ""})` : ""}. Réessaie dans un instant.`);
          }
        }
        return;
      }
      if (r.status === 404) setEtat("inactif");
      setMessage(j.error || `Test non confirmé (HTTP ${r.status}).`);
    } catch {
      setMessage("Le test n'a pas atteint le serveur. Vérifie ta connexion et réessaie.");
    } finally {
      setOccupe(false);
    }
  }, []);

  if (etat === "chargement" || etat === "non-supporte") return null;

  if (etat === "ios-a-installer") {
    return (
      <div className="push-bloc">
        <Share className="push-icone" aria-hidden="true" />
        <div className="push-texte">
          <strong>Notifications sur iPhone</strong>
          <p>
            iOS ne les autorise que depuis l&apos;app installée. Bouton Partager → « Sur
            l&apos;écran d&apos;accueil », puis rouvre Journal depuis l&apos;icône.
          </p>
        </div>
      </div>
    );
  }

  if (etat === "refuse") {
    return (
      <div className="push-bloc">
        <BellOff className="push-icone" aria-hidden="true" />
        <div className="push-texte">
          <strong>Notifications bloquées</strong>
          <p>
            Tu les as refusées pour ce site. Réautorise-les dans les réglages du navigateur,
            puis recharge la page.
          </p>
        </div>
      </div>
    );
  }

  if (etat === "actif") {
    return (
      <div className="push-bloc actif">
        <BellRing className="push-icone" aria-hidden="true" />
        <div className="push-texte">
          <strong>
            <Check className="inline-icone" aria-hidden="true" /> Notifications activées
          </strong>
          <p>
            {appareils != null
              ? `${appareils} appareil${appareils > 1 ? "s" : ""} enregistré${appareils > 1 ? "s" : ""} côté serveur.`
              : "Appareil enregistré."}
            {message ? ` ${message}` : ""}
          </p>
        </div>
        <div className="push-actions">
          <button type="button" onClick={tester} disabled={occupe}>
            {occupe ? <Loader2 className="inline-icone tourne" aria-hidden="true" /> : null} Tester
          </button>
          <button type="button" className="discret" onClick={desactiver} disabled={occupe}>
            Désactiver
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="push-bloc">
      <Bell className="push-icone" aria-hidden="true" />
      <div className="push-texte">
        <strong>Reçois tes rappels sur ce téléphone</strong>
        <p>{message ?? "Active ici les notifications sur cet appareil, puis utilise « Tester » pour vérifier la livraison. Sur iPhone, ouvre l'app depuis son icône sur l'écran d'accueil."}</p>
      </div>
      <div className="push-actions">
        <button type="button" onClick={activer} disabled={occupe}>
          {occupe ? <Loader2 className="inline-icone tourne" aria-hidden="true" /> : null} Activer
        </button>
      </div>
    </div>
  );
}
