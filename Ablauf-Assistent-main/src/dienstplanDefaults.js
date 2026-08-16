// Hier legst du einmalig die Werkseinstellungen für deine Dienstplanung fest.

export const defaultFunctionAssignments = { 
  "Springer": "HS", 
  "MFA Labor": "MT", 
  "MFA Büro": "CS", 
  "MFA Anmeldung": "MC" 
};

export const defaultAllowedRoles = {
  "MC": { "Springer": false, "MFA Labor": true, "MFA Büro": true, "MFA Anmeldung": true },
  "CS": { "Springer": true, "MFA Labor": true, "MFA Büro": true, "MFA Anmeldung": true },
  "HS": { "Springer": true, "MFA Labor": true, "MFA Büro": true, "MFA Anmeldung": true },
  "MT": { "Springer": true, "MFA Labor": true, "MFA Büro": true, "MFA Anmeldung": true },
  "ADMIN": {}
};

export const defaultWeeklyAttendance = {
  "MC": { "Mo": true, "Di": false, "Mi": true, "Do": true, "Fr": true },
  "CS": { "Mo": true, "Di": true, "Mi": true, "Do": false, "Fr": true },
  "HS": { "Mo": true, "Di": true, "Mi": true, "Do": true, "Fr": false },
  "MT": { "Mo": true, "Di": true, "Mi": false, "Do": true, "Fr": true },
  "ADMIN": { "Mo": true, "Di": true, "Mi": true, "Do": true, "Fr": true }
};