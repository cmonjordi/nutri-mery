import math
# ---------- iconos (SVG trazo) ----------
def ic(name, size=16, color="currentColor", sw=1.8):
    P = {
     "sun": '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
     "plate": '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/>',
     "bolt": '<path d="M13 2.8 5.5 13.2h5.6L10 21.2l8.5-11h-5.8z"/>',
     "moon": '<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z"/>',
     "clock": '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
     "air": '<rect x="5" y="3.5" width="14" height="17" rx="4"/><circle cx="12" cy="10" r="3.2"/><path d="M9 16.5h6"/>',
     "pan": '<circle cx="10" cy="13" r="6.5"/><path d="M16.2 10.8 21.5 7"/>',
     "box": '<rect x="3.5" y="8" width="17" height="11" rx="2.5"/><path d="M3.5 11.5h17M8 8V6.2a1.7 1.7 0 0 1 1.7-1.7h4.6A1.7 1.7 0 0 1 16 6.2V8"/>',
     "snow": '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 6.5l2.5-2M9.5 19.5 12 17.5l2.5 2"/>',
     "leaf": '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/>',
     "fire": '<path d="M12 21.5c-4 0-6.5-2.7-6.5-6.3 0-3.4 2.5-5.4 3.8-8.7 1.6 1.8 2 3.4 2 4.6 1.3-.9 2.3-2.6 2.4-4.6 2.7 2.1 4.8 5 4.8 8.6 0 3.7-2.5 6.4-6.5 6.4z"/>',
     "dumb": '<path d="M2.5 12h19M6 7.5v9M9 6v12M15 6v12M18 7.5v9"/>',
     "cart": '<path d="M3 4h2.2l2.2 11h10.4l2-7.5H6.4"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
     "pill": '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M9.6 8.6l4.8 6.8" />',
     "chart": '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
     "check": '<path d="M5 12.5l4.2 4.2L19 7"/>',
     "swap": '<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/>',
     "home": '<path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
     "glass": '<path d="M7 3.5h10l-1.2 16.5H8.2z"/><path d="M7.4 9h9.2"/>',
     "grill": '<path d="M4 9h16a8 8 0 0 1-16 0zM8 17l-2 4.5M16 17l2 4.5M8 5.5c0-1.2 1-1.2 1-2.5M12 5.5c0-1.2 1-1.2 1-2.5M16 5.5c0-1.2 1-1.2 1-2.5"/>',
     "drop": '<path d="M12 3.2c3.3 4.2 6 7.4 6 10.8a6 6 0 0 1-12 0c0-3.4 2.7-6.6 6-10.8z"/>',
     "cal": '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
     "heart": '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    }
    return (f'<svg class="ic" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" '
            f'stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{P[name]}</svg>')

TAGICON = {"airfryer":"air","sartén":"pan","tupper":"box","congelados":"snow","sin fuego":"leaf"}
COL = {"P":"#C8664A","C":"#E2A93B","G":"#8FA89B"}

def ring(m, size=64, w=9):
    """Anillo de macros (por kcal) para cada receta / día."""
    tot = m["P"]*4 + m["C"]*4 + m["G"]*9
    r = (size-w)/2; c = 2*math.pi*r; off = 0; segs = ""
    for k, kc in (("P", m["P"]*4), ("C", m["C"]*4), ("G", m["G"]*9)):
        L = c*kc/tot
        segs += (f'<circle cx="{size/2}" cy="{size/2}" r="{r}" fill="none" stroke="{COL[k]}" stroke-width="{w}" '
                 f'stroke-dasharray="{L-1.5:.2f} {c-L+1.5:.2f}" stroke-dashoffset="{-off:.2f}" '
                 f'transform="rotate(-90 {size/2} {size/2})"/>')
        off += L
    return f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}">{segs}</svg>'

