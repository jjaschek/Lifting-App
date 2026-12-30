"""Führt alle Regressionstests der Lift-App nacheinander aus.

Aufruf:  python3 -I tests/run_all.py [name ...]
Ohne Namen laufen alle Tests. Ein Test gilt als bestanden, wenn er ohne Python-Fehler
endet und in der letzten Zeile keine JavaScript-Fehler meldet ("ERR []").
Screenshots und Ausgaben landen in tests/out/ (nicht im Git).
Voraussetzung: pip install playwright && python3 -m playwright install chromium
"""
import fcntl, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
TESTS = [
    # Kern: Training, Pläne, Übungen
    'v2', 'v25', 'v26', 'exadd', 'lib', 'uni', 'port2', 'revfly', 'ulplan', 'reverse', 'sick', 'friends', 'exsearch',
    # Ernährung, Websuche, Supplemente
    'web', 'tav', 'supp', 'nutri',
    # Cardio, Energie, Muskelkarte, Animationen
    'kick', 'mus', 'perf', 'cardioanim', 'navfix',
    # Gamification
    'game', 'lvl', 'lvup', 'ach',
    # Hinweise, Schritte, Rückblick, Vorlagen, Theme
    'feat', 'stepui',
    # Push, Service Worker, Update, Pausenende-Push (App + Server-Mock)
    'pushui', 'swtest', 'upd', 'restpush', 'worker',
    # Trainings bearbeiten, Bilder im Backup
    'wedit', 'imgbak', 'settype',
    # v2.50: Supersätze, Dropsätze, RIR, Notizen, Scheiben, Tagesform, Plan-Generator, Cardio-Arten, Wasser, Mikros, Fotos
    'v250', 'exnote', 'figs', 'foods', 'suppsel', 'slim', 'focus', 'watch', 'dish', 'ftype',
    # Speichern, mehrere Fenster, Bedienung per Tastatur; IndexedDB-Speicher mit localStorage-Spiegel
    'sync', 'storage', 'storage_hang',
    # Befunde QA-Komplett-Check (Speichern, Import, Timer, Barrierefreiheit …)
    'audit_fix',
    # Grafik-Runde 2 (Makro-Ringe, Diagrammwerte antippen, Leer-Illustrationen, Abzeichen, Rückblick)
    'design2',
    # QA-Befunde Runde 3 (ungesättigte Fette, Zeiträume/TDEE, Training bearbeiten, Bilder bei Import rückgängig)
    'qafix3',
]


def run(name):
    t0 = time.time()
    try:
        p = subprocess.run([sys.executable, '-I', os.path.join(HERE, name + '.py')], cwd=OUT,
                           capture_output=True, text=True, timeout=240)
        out = (p.stdout + p.stderr).strip().splitlines()
        last = out[-1] if out else ''
        ok = p.returncode == 0 and last.strip() == 'ERR []' and 'Traceback' not in p.stderr
        return ok, time.time() - t0, '\n'.join(out[-12:])
    except subprocess.TimeoutExpired:
        return False, time.time() - t0, 'Zeitüberschreitung (240 s)'


def main():
    os.makedirs(OUT, exist_ok=True)
    # Nur ein Testlauf gleichzeitig (die Tests nutzen feste Ports)
    lock = open('/tmp/lift-tests.lock', 'w')
    try: fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        print('Ein anderer Testlauf läuft gerade – warte …', flush=True); fcntl.flock(lock, fcntl.LOCK_EX)
    names = sys.argv[1:] or TESTS
    failed = []
    for n in names:
        ok, dt, log = run(n)
        print(f"{'OK  ' if ok else 'FEHLER'}  {n:<8} {dt:5.1f} s")
        if not ok:
            failed.append(n)
            print('        ' + log.replace('\n', '\n        '))
    print(f"\n{len(names) - len(failed)} von {len(names)} Tests bestanden" + (f" – fehlgeschlagen: {', '.join(failed)}" if failed else ''))
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
