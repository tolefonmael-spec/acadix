# Acadix — Sécurité des Examens & Anti-Triche

## 1. Architecture du Système de Surveillance

### Composants
```
[Navigateur Étudiant]
    │
    ├─ ProctoringClient.js      ← détecte les événements suspects
    ├─ ExamTimer.js             ← timer synchronisé avec le serveur
    ├─ AutoSave.js              ← sauvegarde toutes les 30 secondes
    └─ SecureMode.js            ← verrouillag plein écran + raccourcis
    │
    ▼ WebSocket (chiffré TLS)
    │
[Exam Service — ProctoringEngine]
    │
    ├─ Redis                    ← compteurs d'événements temps réel
    ├─ PostgreSQL               ← journal permanent (proctoring_logs)
    └─ WebSocket → Professeur   ← alertes temps réel
```

---

## 2. Événements Surveillés

| Événement | Code | Sévérité |
|-----------|------|---------|
| Changement d'onglet | `TAB_SWITCH` | Haute |
| Perte de focus fenêtre | `FOCUS_LOSS` | Moyenne |
| Tentative copier | `COPY_ATTEMPT` | Haute |
| Tentative coller | `PASTE_ATTEMPT` | Haute |
| Sortie plein écran | `FULLSCREEN_EXIT` | Haute |
| Ouverture DevTools | `DEVTOOLS_OPEN` | Critique |
| Clic droit | `RIGHT_CLICK` | Faible |
| Raccourci clavier suspect | `KEYBOARD_SHORTCUT` | Moyenne |
| Tentative screenshot | `SCREENSHOT_ATTEMPT` | Critique |

---

## 3. Seuils d'Alerte

```
Événements suspects cumulés:
  1-2  → WARNING  → notification discrète à l'étudiant
  3-4  → ALERT    → notification push au professeur
  5+   → BLOCK    → session suspendue, professeur notifié
```

Ces seuils sont configurables par examen par le professeur.

---

## 4. Mode Examen Sécurisé (Navigateur)

### JavaScript côté client
```javascript
class SecureExamMode {
  enable() {
    // 1. Forcer le plein écran
    document.documentElement.requestFullscreen();
    
    // 2. Désactiver le clic droit
    document.addEventListener('contextmenu', this.block);
    
    // 3. Bloquer les raccourcis dangereux
    document.addEventListener('keydown', (e) => {
      const blocked = [
        'F12', // DevTools
        'PrintScreen',
      ];
      const blockedCombos = [
        { ctrl: true, key: 'c' },  // Copier
        { ctrl: true, key: 'v' },  // Coller
        { ctrl: true, key: 'u' },  // View source
        { ctrl: true, key: 't' },  // Nouvel onglet
        { ctrl: true, key: 'w' },  // Fermer onglet
        { ctrl: true, shift: true, key: 'i' }, // DevTools
        { ctrl: true, shift: true, key: 'j' }, // Console
        { alt: true, key: 'Tab' }, // Changement app
      ];
      
      if (blocked.includes(e.key)) {
        e.preventDefault();
        this.reportEvent('KEYBOARD_SHORTCUT', { key: e.key });
      }
    });
    
    // 4. Détecter le changement d'onglet/focus
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.reportEvent('TAB_SWITCH', {});
      }
    });
    
    window.addEventListener('blur', () => {
      this.reportEvent('FOCUS_LOSS', {});
    });
    
    // 5. Détecter la sortie du plein écran
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) {
        this.reportEvent('FULLSCREEN_EXIT', {});
      }
    });
    
    // 6. Détection DevTools (méthode console timing)
    this.startDevToolsDetection();
  }
  
  startDevToolsDetection() {
    setInterval(() => {
      const threshold = 160;
      if (
        window.outerWidth - window.innerWidth > threshold ||
        window.outerHeight - window.innerHeight > threshold
      ) {
        this.reportEvent('DEVTOOLS_OPEN', {});
      }
    }, 1000);
  }
  
  async reportEvent(type, metadata) {
    // Envoyer via WebSocket
    this.ws.send(JSON.stringify({
      type: 'PROCTORING_EVENT',
      payload: { type, metadata, timestamp: Date.now() }
    }));
  }
}
```

---

## 5. Sauvegarde Automatique

```javascript
class AutoSaveManager {
  constructor(sessionId, interval = 30000) {
    this.sessionId = sessionId;
    this.interval = interval;
    this.pendingSave = false;
  }
  
  start(getAnswers) {
    // Sauvegarde périodique
    this.timer = setInterval(async () => {
      if (!this.pendingSave) {
        await this.save(getAnswers());
      }
    }, this.interval);
    
    // Sauvegarde avant fermeture
    window.addEventListener('beforeunload', (e) => {
      this.save(getAnswers());
      e.preventDefault();
    });
  }
  
  async save(answers) {
    this.pendingSave = true;
    try {
      await fetch(`/api/sessions/${this.sessionId}/answers`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, savedAt: new Date().toISOString() })
      });
    } finally {
      this.pendingSave = false;
    }
  }
}
```

---

## 6. Timer Synchronisé Serveur

Le timer est géré côté serveur dans Redis :
```
Key: exam:timer:{tenant_id}:{session_id}
Value: {end_timestamp_ms}
TTL: duration_minutes * 60
```

Le client récupère le temps restant depuis le serveur toutes les 60 secondes pour resynchroniser en cas de drift.

À expiration :
1. Redis TTL expire → Lambda déclenché
2. Session marquée `AUTO_SUBMITTED`
3. Réponses finales sauvegardées telles quelles
4. Professeur notifié

---

## 7. Rapport de Surveillance (Export PDF)

Chaque session d'examen génère un rapport incluant :
- Identité de l'étudiant + horodatage de connexion
- Timeline complète des événements suspects
- Score final et détail question par question
- Signature numérique SHA-256 du rapport
- IP address et user-agent
