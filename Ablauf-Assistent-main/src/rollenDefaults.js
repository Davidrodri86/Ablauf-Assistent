// Hier legst du einmalig die Werkseinstellungen für alle Arbeitsabläufe fest.
// Das ist der unzerstörbare Standard, falls die Datenbank je gelöscht wird.

export const defaultSchedules = {
  "MFA Labor": [
    {
      "time": "08:00 - 08:15",
      "room": "Labor",
      "tasks": [
        "Tagesansicht im Kalender anschauen",
        "Online-Terminanfragen beantworten",
        "Ablagen für Blutentnahme vorbereiten",
        "Medizintechnik anschalten"
      ]
    },
    {
      "time": "08:15 - 08:50",
      "room": "Labor",
      "tasks": [
        "Blutentnahmen",
        "Zentrifugieren",
        "IGeL nachmelden falls vorhanden"
      ]
    },
    {
      "time": "08:50 - 09:30",
      "room": "Labor",
      "tasks": [
        "Funktion"
      ]
    },
    {
      "time": "09:30 - 09:45",
      "room": "Pause",
      "tasks": [
        "10 Min Pause"
      ]
    },
    {
      "time": "09:45 - 10:00",
      "room": "Anmeldung 1",
      "tasks": [
        "Für Anmeldung (Pause) einspringen",
        "Patienten empfangen",
        "Doccelerate 'MFA Eingang'",
        "Doccelerate 'MFA VO/AU'"
      ]
    },
    {
      "time": "10:00 - 10:15",
      "room": "Anmeldung 2",
      "tasks": [
        "Rest Blutentnahmen & Funktion",
        "Telefon freischalten und Anrufe annehmen",
        "Patienten aufrufen & Check-Ups prüfen",
        "Nur aufstehen wenn Check-Ups nötig"
      ]
    },
    {
      "time": "10:15 - 11:00",
      "room": "Anmeldung 2",
      "tasks": [
        "Patienten aufrufen & Check-Ups prüfen",
        "Nur aufstehen wenn Check-Ups nötig",
        "T2med 'Nacharbeiten', Blutentnahme und Funktion",
        "Doccelerate 'MFA Eingang'"
      ]
    },
    {
      "time": "11:00 - 12:00",
      "room": "Anmeldung 2",
      "tasks": [
        "Patienten aufrufen & Check-Ups prüfen",
        "Nur aufstehen wenn Check-Ups nötig",
        "T2med 'Nacharbeiten', Blutentnahme und Funktion",
        "Doccelerate 'MFA Eingang'"
      ]
    },
    {
      "time": "12:00 - 12:30",
      "room": "Anmeldung 2",
      "tasks": [
        "T2med 'Nacharbeiten'",
        "Laboraufträge für morgen & Hausbesuche",
        "Checkliste Anmeldung",
        "Doccelerate 'MFA To-Do'"
      ]
    },
    {
      "time": "12:30 - 13:00",
      "room": "Labor",
      "tasks": [
        "T2med 'Nacharbeiten'",
        "Laboraufträge für morgen & Hausbesuche",
        "Labor aufräumen",
        "Kühlschranktemperatur dokumentieren",
        "Desinfizieren und lüften",
        "Doccelerate 'MFA To-Do'"
      ]
    }
  ],
  "MFA Anmeldung": [
    {
      "time": "08:00 - 08:15",
      "room": "Anmeldung 1",
      "tasks": [
        "Doccelerate 'MFA Eingang'",
        "T2med 'To-Do MFAs dringlich'"
      ]
    },
    {
      "time": "08:15 - 09:00",
      "room": "Anmeldung 1",
      "tasks": [
        "Patienten empfangen",
        "T2med 'To-Do MFAs dringlich'",
        "Doccelerate 'MFA Eingang'",
        "Doccelerate 'MFA VO/AU'"
      ]
    },
    {
      "time": "09:00 - 09:45",
      "room": "Anmeldung 1",
      "tasks": [
        "Patienten empfangen",
        "T2med 'To-Do MFAs dringlich'",
        "Doccelerate 'MFA Eingang'",
        "Doccelerate 'MFA VO/AU'"
      ]
    },
    {
      "time": "09:45 - 10:00",
      "room": "Pause",
      "tasks": [
        "10 Min Pause"
      ]
    },
    {
      "time": "10:00 - 11:00",
      "room": "Anmeldung 1",
      "tasks": [
        "Patienten empfangen",
        "T2med 'To-Do MFAs dringlich'",
        "Doccelerate 'MFA Eingang'",
        "Doccelerate 'MFA VO/AU'"
      ]
    },
    {
      "time": "11:00 - 12:00",
      "room": "Anmeldung 1",
      "tasks": [
        "Patienten empfangen",
        "T2med 'To-Do MFAs dringlich'",
        "Doccelerate 'MFA Eingang'",
        "Doccelerate 'MFA VO/AU'"
      ]
    },
    {
      "time": "12:00 - 12:30",
      "room": "Anmeldung 1",
      "tasks": [
        "Patienten empfangen",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Doccelerate 'MFA Eingang'",
        "Doccelerate 'MFA VO/AU'"
      ]
    },
    {
      "time": "12:30 - 13:00",
      "room": "Anmeldung 1",
      "tasks": [
        "Post holen und bearbeiten",
        "Arbeitsplätze und Anmeldung aufräumen",
        "Patmed Rezepte abarbeiten",
        "Rezeptetelefon abarbeiten",
        "Doccelerate 'MFA VO/AU'"
      ]
    }
  ],
  "MFA Büro": [
    {
      "time": "08:00 - 08:15",
      "room": "Anmeldung 2",
      "tasks": [
        "Ablage 'dringlich' Anmeldung",
        "Terminanfragen von Doccelerate gleich zurückrufen",
        "Falls nicht erreicht: in T2med 'To-Do MFAs dringlich'"
      ]
    },
    {
      "time": "08:15 - 09:00",
      "room": "Anmeldung 2",
      "tasks": [
        "Patienten empfangen",
        "Ablage 'dringlich' Anmeldung",
        "Terminanfragen von Doccelerate gleich zurückrufen",
        "Falls nicht erreicht: in T2med 'To-Do MFAs dringlich'",
        "T2med 'To-Do MFAs wenig Zeit'"
      ]
    },
    {
      "time": "09:00 - 09:30",
      "room": "Büro",
      "tasks": [
        "Telefon annehmen",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Online-Terminanfragen beantworten"
      ]
    },
    {
      "time": "09:30 - 10:00",
      "room": "Büro",
      "tasks": [
        "Telefon annehmen",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Online-Terminanfragen beantworten",
        "Doccelerate 'MFA To-Do'"
      ]
    },
    {
      "time": "10:00 - 10:15",
      "room": "Pause",
      "tasks": [
        "10 Min Pause"
      ]
    },
    {
      "time": "10:15 - 11:00",
      "room": "Büro",
      "tasks": [
        "Telefon annehmen",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Online-Terminanfragen beantworten",
        "Doccelerate 'MFA To-Do'"
      ]
    },
    {
      "time": "11:00 - 12:00",
      "room": "Büro",
      "tasks": [
        "Telefon annehmen",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Online-Terminanfragen beantworten",
        "Doccelerate 'MFA To-Do'"
      ]
    },
    {
      "time": "12:00 - 12:30",
      "room": "Büro",
      "tasks": [
        "Telefon annehmen",
        "Abrechnung HZV",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Doccelerate 'MFA To-Do'"
      ]
    },
    {
      "time": "12:30 - 13:00",
      "room": "Büro",
      "tasks": [
        "Abrechnung HZV",
        "Doccelerate 'MFA To-Do'",
        "Ablage 'dringlich' Anmeldung"
      ]
    }
  ],
  "Springer": [
    {
      "time": "08:00 - 08:15",
      "room": "Springer",
      "tasks": [
        "Schubladen der Behandlungszimmer auffüllen",
        "Drucker und Büroartikel der Anmeldung auffüllen",
        "Drucker und Büroartikel des Labors auffüllen"
      ]
    },
    {
      "time": "08:15 - 09:00",
      "room": "Büro",
      "tasks": [
        "T2med 'To-Do MFAs wenig Zeit'",
        "T2med 'To-Do MFAs hat Zeit'",
        "Doccelerate 'MFA To-Do'"
      ]
    },
    {
      "time": "09:00 - 09:30",
      "room": "Anmeldung 2",
      "tasks": [
        "Ablage \"dringlich\" Anmeldung",
        "Kombinierte Suche \"DMP ausfüllen\" abarbeiten",
        "Kombinierte Suche \"Vorsorge möglich\" anrufen"
      ]
    },
    {
      "time": "09:30 - 10:00",
      "room": "Anmeldung 2",
      "tasks": [
        "Ablage \"dringlich\" Anmeldung",
        "Kombinierte Suche \"DMP ausfüllen\" abarbeiten",
        "Kombinierte Suche \"Vorsorge möglich\" anrufen"
      ]
    },
    {
      "time": "10:00 - 10:15",
      "room": "Pause",
      "tasks": [
        "10 Min Pause"
      ]
    },
    {
      "time": "10:15 - 12:00",
      "room": "Hausbesuch (Unterwegs)",
      "tasks": [
        "Hausbesuchstasche & Tablet einpacken",
        "\"Start Hausbesuch\" abhaken",
        "Hausbesuch durchführen",
        "Dokumentation",
        "Aufgaben falls nötig nacharbeiten",
        "Hausbesuchstasche & Tablet fertigmachen für nächsten Hausbesuch"
      ]
    },
    {
      "time": "12:00 - 13:00",
      "room": "Feierabend",
      "tasks": [
        "Überstunden abarbeiten"
      ]
    }
  ],
  "Sonderzeit MC (13-14 Uhr)": [
    {
      "time": "13:00 - 14:00",
      "room": "Büro",
      "tasks": [
        "Rezeptetelefon abhören",
        "e-Arztbriefe in Vertretungszeit",
        "T2med 'To-Do MFAs hat Zeit'",
        "Doccelerate 'MFA To-Do'",
        "Schreddern"
      ]
    }
  ],
  "Donnerstag Büro (12-13 Uhr)": [
    {
      "time": "12:00 - 12:30",
      "room": "Büro",
      "tasks": [
        "Telefon annehmen",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Doccelerate 'MFA To-Do'"
      ]
    },
    {
      "time": "12:30 - 13:00",
      "room": "Büro",
      "tasks": [
        "Ablage 'dringlich' Anmeldung",
        "T2med 'To-Do MFAs wenig Zeit'",
        "Doccelerate 'MFA To-Do'"
      ]
    }
  ]
};
