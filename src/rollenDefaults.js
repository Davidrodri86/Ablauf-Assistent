// Werkseinstellungen für alle Arbeitsabläufe.
export const defaultSchedules = {
  "MFA Labor": [
    {
      "time": "08:00 - 08:15",
      "room": "Labor",
      "tasks": [
        "Medizintechnik anschalten",
        "Ablagen für Blutentnahme vorbereiten",
        "Tagesansicht im Kalender anschauen",
        "Online-Terminanfragen beantworten",
        "Haustüre für Patienten öffnen"
      ]
    },
    {
      "time": "08:15 - 09:00",
      "room": "Labor",
      "tasks": [
        "Blutentnahmen",
        "Zentrifugieren",
        "IGeL nachmelden falls vorhanden",
        "Laboraufträge im Starnet versenden"
      ]
    },
    {
      "time": "09:00 - 09:45",
      "room": "Labor",
      "tasks": [
        "Funktion"
      ]
    },
    {
      "time": "09:45 - 10:00",
      "room": "Labor",
      "tasks": [
        "Laboraufträge für morgen & Hausbesuche vorbereiten",
        "Labor aufräumen",
        "Kühlschranktemperatur dokumentieren",
        "Laborfahrer bestellen falls nachmittags Blut",
        "Röhrchen für Folgetag bekleben und Blutabnahmen in Becherchen vorbereiten"
      ]
    },
    {
      "time": "10:00 - 11:00",
      "room": "Labor",
      "tasks": [
        "Impfungen",
        "Labor aufräumen"
      ]
    },
    {
      "time": "11:00 - 12:30",
      "room": "Anmeldung 2",
      "tasks": [
        "Patienten aufrufen & Check-Ups prüfen",
        "Check-Ups an der Anmeldung abarbeiten, nur GBAs im Sprechzimmer durchführen",
        "T2med 'Nacharbeiten', Blutentnahme und Funktion",
        "DocMaite: Listen von links nach rechts abarbeiten",
        "T2med 'To-Do MFAs hat Zeit'"
      ]
    },
    {
      "time": "12:30 - 13:00",
      "room": "Anmeldung 2",
      "tasks": [
        "Checkliste Anmeldung",
        "Post holen und bearbeiten",
        "Arbeitsplätze und Anmeldung aufräumen"
      ]
    }
  ],
  "MFA Anmeldung": [
    {
      "time": "08:00 - 08:15",
      "room": "Anmeldung 1",
      "tasks": [
        "DocMaite 'MFA Eingang'",
        "T2med 'To-Do MFAs dringlich'"
      ]
    },
    {
      "time": "08:15 - 12:30",
      "room": "Anmeldung 1",
      "tasks": [
        "Patienten empfangen",
        "DocMaite 'MFA Eingang'",
        "DocMaite 'MFA VO/AU'"
      ]
    },
    {
      "time": "12:30 - 13:00",
      "room": "Anmeldung 1",
      "tasks": [
        "Lüften",
        "Wartezimmer aufräumen",
        "Desinfizieren",
        "Fenster schließen"
      ]
    }
  ],
  "MFA Büro": [
    {
      "time": "08:00 - 09:00",
      "room": "Anmeldung 2",
      "tasks": [
        "Ablage 'dringlich' Anmeldung",
        "Terminanfragen von DocMaite gleich zurückrufen",
        "Falls nicht erreicht: in T2med 'To-Do MFAs dringlich'",
        "T2med 'To-Do MFAs dringlich'",
        "Patienten ohne Termin empfangen"
      ]
    },
    {
      "time": "09:00 - 12:00",
      "room": "Büro",
      "tasks": [
        "Telefon annehmen",
        "Online-Terminanfragen beantworten",
        "Patmed Rezepte abarbeiten",
        "Patmed Messenger abarbeiten",
        "Ablage 'dringlich' Anmeldung",
        "DocMaite: Listen von links nach rechts abarbeiten",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Rezeptttelefon abarbeiten"
      ]
    },
    {
      "time": "12:00 - 12:30",
      "room": "Büro",
      "tasks": [
        "Telefon annehmen",
        "DocMaite: Listen von links nach rechts abarbeiten",
        "T2med 'To-Do MFAs' von oben nach unten abarbeiten"
      ]
    },
    {
      "time": "12:30 - 13:00",
      "room": "Büro",
      "tasks": [
        "DocMaite: Listen von links nach rechts abarbeiten",
        "T2med 'To-Do MFAs' von oben nach unten abarbeiten"
      ]
    }
  ],
  "Springer": [
    {
      "time": "08:00 - 10:30",
      "room": "Hausbesuch (Unterwegs)",
      "tasks": [
        "Hausbesuchstasche & Tablet einpacken",
        "'Start Hausbesuch' abhaken",
        "Hausbesuch durchführen",
        "Dokumentation",
        "Aufgaben falls nötig nacharbeiten",
        "Hausbesuchstasche & Tablet fertigmachen für nächsten Hausbesuch"
      ]
    },
    {
      "time": "10:30 - 12:00",
      "room": "Labor",
      "tasks": [
        "DMP-Ordner abarbeiten: 'Neue eDokumentation anlegen' bei Pat. mit aktuellem Fall in diesem Quartal",
        "DocMaite: Listen von links nach rechts abarbeiten",
        "T2med 'To-Do MFAs wenig Zeit'",
        "T2med 'To-Do MFAs hat Zeit'",
        "DMP Liste abarbeiten"
      ]
    },
    {
      "time": "12:00 - 13:00",
      "room": "Feierabend",
      "tasks": [
        "Springer soll wenn möglich jetzt Überstunden abarbeiten"
      ]
    }
  ],
  "Abrechnung": [
    {
      "time": "12:00 - 13:00",
      "room": "Büro",
      "tasks": [
        "HZV Abrechnung",
        "ArztDashboard HZV abarbeiten",
        "Kombinierte Suchen HZV in T2med"
      ]
    }
  ],
  "Nachmittag Anmeldung": [
    {
      "time": "08:00 - 09:00",
      "room": "Labor",
      "tasks": [
        "Neue Aufgabe"
      ]
    }
  ],
  "Nachmittag Labor": [
    {
      "time": "08:00 - 09:00",
      "room": "Labor",
      "tasks": [
        "Neue Aufgabe"
      ]
    }
  ],
  "13.00 - 14.00 Uhr": [
    {
      "time": "13:00 - 14:00",
      "room": "Büro",
      "tasks": [
        "Schubladen Behandlungszimmer auffüllen",
        "Drucker und Büroartikel auffüllen",
        "eArztbriefe anlegen und speichern",
        "T2med 'To-Do MFAs' - Aufgaben die unbedingt heute noch erledigt werden müssen",
        "DocMaite: Listen von links nach rechts abarbeiten"
      ]
    }
  ]
};
