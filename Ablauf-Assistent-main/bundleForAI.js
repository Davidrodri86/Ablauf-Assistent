import fs from 'fs';
import path from 'path';

// Welche Ordner sollen durchsucht werden? (Standard: der gesamte src-Ordner)
const DIRECTORIES_TO_SCAN = ['src']; 
const OUTPUT_FILE = 'gesamter_code.txt';

let outputContent = '';

// Erstellt den schicken Header für jede Datei
function createHeader(filePath) {
    const separator = '='.repeat(60);
    // Ersetzt Windows-Backslashes durch normale Slashes für bessere Lesbarkeit
    const cleanPath = filePath.replace(/\\/g, '/'); 
    return `\n// ${separator}\n// DATEI: ${cleanPath}\n// ${separator}\n\n`;
}

// Rekursive Suchfunktion
function scanDir(dir) {
    if (!fs.existsSync(dir)) return;
    
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        
        // Ordner weiter durchsuchen (aber assets ignorieren)
        if (stat.isDirectory()) {
            if (file !== 'assets') {
                scanDir(fullPath);
            }
        } 
        // Nur Javascript- und Vue-Dateien aufsammeln
        else if (fullPath.endsWith('.vue') || fullPath.endsWith('.js')) {
            const content = fs.readFileSync(fullPath, 'utf-8');
            outputContent += createHeader(fullPath);
            outputContent += content + '\n\n';
        }
    }
}

console.log('🔍 Sammle Code für die KI ein...');

// Skript starten
DIRECTORIES_TO_SCAN.forEach(scanDir);
fs.writeFileSync(OUTPUT_FILE, outputContent, 'utf-8');

console.log(`✅ Fertig! Dein Master-Dokument wurde erstellt: ${OUTPUT_FILE}`);