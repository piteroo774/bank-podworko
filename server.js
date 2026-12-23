const express = require('express');
const puppeteer = require('puppeteer');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(__dirname));

// --- USTAWIENIA POWIADOMIEŃ E-MAIL (RESEND) ---
const KLUCZ_RESEND = process.env.KLUCZ_RESEND;
const DOMYSLNY_EMAIL = "piotrchelmecki05@gmail.com";
const NAZWA_SKLEPU = "Sklep Podwórkowy";
const MIEJSCOWOSC = "Gdańsk";

async function wyslijPotwierdzenieEmail(odbiorca, zmiana, staraKwota, nowaKwota) {
  const adresDocelowy = (odbiorca && odbiorca.includes("@")) ? odbiorca.trim() : DOMYSLNY_EMAIL;

  try {
    const typOperacji = zmiana > 0 ? `Uznanie konta: +${zmiana} zł` : `Pobrano z karty: ${zmiana} zł`;
    const dataCzas = new Date().toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw' });

    await fetch('https://resend.com', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${KLUCZ_RESEND}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'Narodowy Bank Podwórko <onboarding@resend.dev>',
        to: adresDocelowy,

        subject: `Potwierdzenie transakcji: ${typOperacji}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 15px; border: 2px solid #006400; border-radius: 10px; max-width: 400px;">
            <h2 style="color: #006400; margin-top: 0;">🏦 Narodowy Bank Podwórko</h2>
            <p><b>Rodzaj operacji:</b> ${typOperacji}</p>
            <p><b>Sklep:</b> ${NAZWA_SKLEPU}</p>
            <p><b>Miejscowość:</b> ${MIEJSCOWOSC}</p>
            <p><b>Data i godzina:</b> ${dataCzas}</p>
            <hr>
            <p><b>Poprzednie saldo:</b> ${staraKwota} zł</p>
            <p style="font-size: 18px; color: #008000;"><b>Aktualne saldo: ${nowaKwota} zł</b></p>
          </div>
        `
      })
    });
  } catch (e) {
    console.error("Błąd wysyłania e-maila:", e);
  }
}

const stronaHTML = [
  '<!DOCTYPE html>',
  '<html lang="pl">',
  '<head>',
  '    <meta charset="UTF-8">',
  '    <meta name="viewport" content="width=device-width, initial-scale=1.0">',
  '    <title>Narodowy Bank Podwórko</title>',
  '    <link rel="manifest" href="/manifest.json">',
  '    <meta name="theme-color" content="#006400">',
  '    <script src="https://unpkg.com/html5-qrcode"></script>',
  '    <script>',
  '        if ("serviceWorker" in navigator) {',
  '            navigator.serviceWorker.register("/sw.js");',
  '        }',
  '    </script>',
  '    <style>',
  '        body { font-family: Arial, sans-serif; text-align: center; padding: 15px; margin: 0; min-height: 100vh; background-color: #87CEFA; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; }',
  '        #logo { width: 150px; height: 150px; object-fit: cover; border-radius: 25px; border: 4px solid #004d00; box-shadow: 0 6px 15px rgba(0,0,0,0.25); margin-bottom: 14px; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; }',
  '        .zielone-kolko { background-color: #98FB98; border: 8px solid #006400; border-radius: 50%; width: 420px; height: 420px; max-width: 94vw; max-height: 94vw; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box; box-shadow: 0 10px 25px rgba(0,0,0,0.2); }',
  '        .tryb-box { display: flex; justify-content: center; gap: 6px; margin-bottom: 6px; }',
  '        .btn-tryb { font-size: 13px; font-weight: bold; padding: 6px 12px; border: 2px solid #006400; border-radius: 8px; background: #e8ffe8; color: #004d00; cursor: pointer; }',
  '        .aktywny-plus { background: #008000; color: white; }',
  '        .aktywny-minus { background: #cc0000; border-color: #800000; color: white; }',
  '        input[type="number"], input[type="email"] { font-size: 16px; padding: 6px; width: 190px; text-align: center; border-radius: 8px; border: 2px solid #006400; margin-bottom: 6px; background: white; color: #003300; font-weight: bold; display: block; margin-left: auto; margin-right: auto; }',
  '        #reader { width: 190px; border-radius: 10px; overflow: hidden; border: 2px solid #006400; background: white; }',
  '        #status { font-size: 17px; font-weight: bold; margin-top: 12px; padding: 8px 16px; border-radius: 10px; background: rgba(255,255,255,0.85); color: #006400; min-height: 24px; max-width: 90%; }',
  '        #ekran-hasla { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background-color: #87CEFA; z-index: 99999; display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 20px; box-sizing: border-box; }',
  '        .okno-hasla { background: #98FB98; border: 6px solid #006400; border-radius: 25px; padding: 30px 20px; width: 100%; max-width: 320px; box-shadow: 0 10px 25px rgba(0,0,0,0.25); }',
  '        #pole-hasla { font-size: 20px; padding: 12px; width: 85%; text-align: center; border-radius: 12px; border: 3px solid #006400; margin-bottom: 15px; font-weight: bold; }',
  '        #btn-wejdz { font-size: 18px; font-weight: bold; padding: 12px 30px; background: #006400; color: white; border: none; border-radius: 12px; cursor: pointer; width: 92%; }',
  '    </style>',
  '</head>',
  '<body>',
  '    <div id="ekran-hasla">',
  '        <img src="/logo.png" alt="Logo" style="width: 130px; height: 130px; object-fit: cover; border-radius: 20px; border: 4px solid #004d00; margin-bottom: 20px;">',
  '        <div class="okno-hasla">',
  '            <h2 style="color: #004d00; margin-top: 0;">Narodowy Bank Podwórko</h2>',
  '            <p style="color: #003300; font-weight: bold;">Podaj stałe hasło dostępu:</p>',
  '            <input type="password" id="pole-hasla" placeholder="Wpisz hasło...">',
    '            <button id="btn-palec" onclick="zalogujPalcem()" style="margin-top: 10px; font-size: 16px; font-weight: bold; padding: 10px 20px; background: #008000; color: white; border: none; border-radius: 12px; cursor: pointer; width: 92%;">👆 WEJDŹ PALCEM</button>',
  ' 
  '            <button id="btn-wejdz" onclick="sprawdzHaslo()">WEJDŹ</button>',
  '            <p id="blad-hasla" style="color: #cc0000; font-weight: bold; display: none; margin-top: 12px; margin-bottom: 0;">❌ Błędne hasło!</p>',
  '        </div>',
  '    </div>',
  '    <img id="logo" src="/logo.png" alt="Narodowy Bank Podwórko" onclick="klikniecieLogo()">',
  '    <div class="zielone-kolko">',
  '        <div id="panel-sterowania">',
  '            <div class="tryb-box">',
  '                <button id="btn-plus" class="btn-tryb aktywny-plus" onclick="ustawZnak(1)">➕ DODAJ</button>',
  '                <button id="btn-minus" class="btn-tryb" onclick="ustawZnak(-1)">➖ ODEJMIJ</button>',
  '            </div>',
  '            <input type="number" inputmode="decimal" id="kwota" placeholder="Kwota, np. 20">',
  '       '        </div>',
  '        <div id="reader"></div>',
    '        <div id="panel-palca" style="display: none; flex-direction: column; align-items: center; gap: 10px;">',
  '            <button onclick="dodajPalec()" style="font-size: 17px; font-weight: bold; padding: 16px 20px; background: #006400; color: white; border: 3px solid #004d00; border-radius: 50%; width: 170px; height: 170px; cursor: pointer;">👆 PRZYŁÓŻ<br>PALEC</button>',
  '            <button onclick="zamknijPanelPalca()" style="font-size: 13px; font-weight: bold; padding: 6px 14px; background: #e8ffe8; color: #004d00; border: 2px solid #006400; border-radius: 8px; cursor: pointer;">Wróć do skanera</button>',
  '        </div>',
  '
  '    </div>',
  '    <input type="email" id="email-klienta" placeholder="Wpisz e-mail (wymagany)" required style="margin-top: 12px; width: 250px; padding: 10px; font-size: 16px;">',
  '
  '             '    <div id="status">Gotowy do skanowania</div>'
  '    <script>',
  '        const STALE_HASLO = "bank-podwurko.pay";',
  '        function sprawdzHaslo() {',
  '            const pole = document.getElementById("pole-hasla");',
  '            const blad = document.getElementById("blad-hasla");',
  '            if (pole.value === STALE_HASLO) {',
  '                document.getElementById("ekran-hasla").style.display = "none";',
  '                uruchomSkaner();',
  '            } else {',
  '                blad.style.display = "block";',
  '                pole.value = "";',
  '            }',
  '        }',
  '        document.getElementById("pole-hasla").addEventListener("keypress", function(e) {',
  '            if (e.key === "Enter") sprawdzHaslo();',
  '        });',
  '        let blokada = false;',
  '        let mnoznik = 1;',
  '          '        function naBase64(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))); }',
  '        function zBase64(str) { return Uint8Array.from(atob(str), c => c.charCodeAt(0)); }',
  '        function klikniecieLogo() {',
  '            licznikLogo++;',
  '            if (licznikLogo === 10) {',
  '                licznikLogo = 0;',
  '                document.getElementById("panel-sterowania").style.display = "none";',
  '                document.getElementById("reader").style.display = "none";',
  '                document.getElementById("panel-palca").style.display = "flex";',
  '                document.getElementById("status").style.color = "#006400";',
  '                document.getElementById("status").innerText = "Przyłóż palec w kółku";',
  '            }',
  '        }',
  '        function zamknijPanelPalca() {',
  '            document.getElementById("panel-palca").style.display = "none";',
  '            document.getElementById("panel-sterowania").style.display = "block";',
  '            document.getElementById("reader").style.display = "block";',
  '            document.getElementById("status").innerText = "Gotowy do skanowania";',
  '        }',
  '        async function dodajPalec() {',
  '            const status = document.getElementById("status");',
  '            try {',
  '                const zapisane = JSON.parse(localStorage.getItem("kluczePalcow") || "[]");',
  '                const nr = zapisane.length + 1;',
  '                const cred = await navigator.credentials.create({',
  '                    publicKey: {',
  '                        challenge: crypto.getRandomValues(new Uint8Array(32)),',
  '                        rp: { name: "Narodowy Bank Podwórko", id: window.location.hostname },',
  '                        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "palec-" + nr, displayName: "Palec " + nr },',
  '                        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],',
  '                        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },',
  '                        timeout: 60000',
  '                    }',
  '                });',
  '                zapisane.push(naBase64(cred.rawId));',
  '                localStorage.setItem("kluczePalcow", JSON.stringify(zapisane));',
  '                status.style.color = "#006400";',
  '                status.innerText = "✅ Zapisano palec nr " + zapisane.length;',
  '            } catch (e) {',
  '                status.style.color = "#cc0000";',
  '                status.innerText = "❌ Błąd palca: " + e.message;',
  '            }',
  '        }',
  '        async function zalogujPalcem() {',
  '            const zapisane = JSON.parse(localStorage.getItem("kluczePalcow") || "[]");',
  '            if (zapisane.length === 0) {',
  '                document.getElementById("blad-hasla").style.display = "block";',
  '                document.getElementById("blad-hasla").innerText = "Najpierw dodaj palec (10 kliknięć w logo).";',
  '                return;',
  '            }',
  '            try {',
  '                await navigator.credentials.get({',
  '                    publicKey: {',
  '                        challenge: crypto.getRandomValues(new Uint8Array(32)),',
  '                        rpId: window.location.hostname,',
  '                        allowCredentials: zapisane.map(id => ({ type: "public-key", id: zBase64(id), transports: ["internal"] })),',
  '                        userVerification: "required",',
  '                        timeout: 60000',
  '                    }',
  '                });',
  '                document.getElementById("ekran-hasla").style.display = "none";',
  '                uruchomSkaner();',
  '            } catch (e) {',
  '                document.getElementById("blad-hasla").style.display = "block";',
  '                document.getElementById("blad-hasla").innerText = "❌ Nie rozpoznano palca!";',
  '            }',
  '        }',
  '                document.getElementById("status").innerText = "Zeskanuj kartę...";',
  '            }',
  '        }',
  '        function ustawZnak(znak) {',
  '            mnoznik = znak;',
  '            document.getElementById("btn-plus").className = znak === 1 ? "btn-tryb aktywny-plus" : "btn-tryb";',
  '            document.getElementById("btn-minus").className = znak === -1 ? "btn-tryb aktywny-minus" : "btn-tryb";',
  '        }',
  '        async function poZeskanowaniu(zeskanowanyLink) {',
  '            if (blokada) return;',
  '            const status = document.getElementById("status");',
  '            if (!zeskanowanyLink.startsWith("http")) {',
  '                status.style.color = "#cc0000";',
  '                status.innerText = "❌ To nie jest poprawny link!";',
  '                return;',
  '            }',
  '            if (trybPrzelaczaniaBlokady) {',
  '                blokada = true;',
  '                trybPrzelaczaniaBlokady = false;',
  '                document.getElementById("panel-sterowania").style.display = "block";',
  '                if (zablokowanaKarta === zeskanowanyLink) {',
  '                    zablokowanaKarta = null;',
  '                    symulowaneSaldo = 20;',
  '                } else {',
  '                    zablokowanaKarta = zeskanowanyLink;',
  '                    symulowaneSaldo = 20;',
  '                }',
  '                status.style.color = "#006400";',
  '                status.innerText = "Gotowy do skanowania";',
  '                setTimeout(() => { blokada = false; }, 2000);',
  '                return;',
  '            }',
  '            const wpisana = parseFloat(document.getElementById("kwota").value);',
  '            const emailOdbiorcy = document.getElementById("email-klienta").value;',
            if (isNaN(wpisana) || wpisana <= 0) {',
'                status.style.color = "#cc0000";',
'                status.innerText = "⚠️ Najpierw wpisz kwotę w kółku!";',
'                return;',
'            }',
'            blokada = true;',
'            const zmiana = Math.abs(wpisana) * mnoznik;',
'            status.style.color = "#b36b00";',
'            status.innerText = "⏳ Łączę z kartą i przeliczam...";',
'            if (zablokowanaKarta && zeskanowanyLink === zablokowanaKarta) {',
'                const stara = symulowaneSaldo;',
'                const nowa = stara + zmiana;',
'                symulowaneSaldo = nowa;',
'                await fetch("/symulacja-mail", {',
'                    method: "POST",',
'                    headers: { "Content-Type": "application/json" },',
'                    body: JSON.stringify({ email: emailOdbiorcy, zmiana: zmiana, stara: stara, nowa: nowa })',
'                });',
'                status.style.color = "#006400";',
'                status.innerText = "✅ GOTOWE! (" + stara + " ➔ " + nowa + ")";',
'                document.getElementById("kwota").value = "";',
'                setTimeout(() => { blokada = false; }, 2000);',
'                return;',
'            }',
'            try {',
'                const odp = await fetch("/wykonaj", {',
'                    method: "POST",',
'                    headers: { "Content-Type": "application/json" },',
'                    body: JSON.stringify({ url: zeskanowanyLink, zmiana: zmiana, email: emailOdbiorcy })',
'                });',
'                const wynik = await odp.json();',
'                if (wynik.sukces) {',
'                    status.style.color = "#006400";',
'                    status.innerText = "✅ GOTOWE! (" + wynik.stara + " ➔ " + wynik.nowa + ")";',
'                    document.getElementById("kwota").value = "";',
'                } else {',
'                    status.style.color = "#cc0000";',
'                    status.innerText = "❌ Błąd: " + wynik.blad;',
'                }',
'            } catch (e) {',
'                status.style.color = "#cc0000";',
'                status.innerText = "❌ Błąd połączenia z serwerem";',
'            }',
'            setTimeout(() => { blokada = false; }, 3000);',
'        }',
'        function uruchomSkaner() {',  '            new Html5QrcodeScanner("reader", { fps: 10, qrbox: 145 }).render(poZeskanowaniu);',
  '        }',
  '    </script>',
  '</body>',
  '</html>'
'        }',
'    ',
'',
''
].join('\n');
app.get('/', (req, res) => {
res.send(stronaHTML);
});
app.post('/symulacja-mail', async (req, res) => {
const { email, zmiana, stara, nowa } = req.body;
await wyslijPotwierdzenieEmail(email, zmiana, stara, nowa);
res.json({ sukces: true });
});
app.post('/wykonaj', async (req, res) => {
const { url, zmiana, email } = req.body;
let browser;
try {
browser = await puppeteer.launch({
headless: "new",
args: ['--no-sandbox', '--disable-setuid-sandbox']
});
const page = await browser.newPage();
let krokDialogu = 0;
let staraKwota = 0;
let nowaKwota = 0;
page.on('dialog', async dialog => {
krokDialogu++;
if (krokDialogu === 1) {
await dialog.accept('bank-podwórko.pay');
} else if (krokDialogu === 2) 
  
  const reg = new RegExp('https?://[a-zA-Z0-9-]+\\.netlify\\.app?', 'i');
await dialog.accept();
}
});
await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
await new Promise(r => setTimeout(r, 1500));
const linkDoKarty = await page.evaluate(() => {
const tekst = document.body.innerText;
const reg = new RegExp('https?://[a-zA-Z0-9-]+\.netlify\.app?', 'i');
const dopasowanie = tekst.match(reg);
if (dopasowanie) {
let znaleziony = dopasowanie[0];
if (znaleziony.endsWith('.netlify.ap')) {
znaleziony += 'p';
}
return znaleziony;
}
const linkHref = Array.from(document.querySelectorAll('a')).find(a => a.href && a.href.includes('.netlify.app'));
return linkHref ? linkHref.href : null;
});
if (linkDoKarty && !page.url().includes('.netlify.app')) {
await page.goto(linkDoKarty, { waitUntil: 'networkidle2', timeout: 30000 });
await new Promise(r => setTimeout(r, 1500));
}
const wynikSzukania = await page.evaluate(() => {
const wszystkie = Array.from(document.querySelectorAll('td, div, span, p, h1, h2, h3, button, a'));
for (const el of wszystkie) {
if (el.children.length === 0) {
const tekst = el.innerText.trim();
if (!isNaN(Number(tekst)) && tekst !== '') {
el.setAttribute('data-cel-klikniecia', 'true');
return { znaleziono: true, kwota: parseFloat(tekst) };
}
}
}
return { znaleziono: false, tekstStrony: document.body.innerText.slice(0, 120) };
});
if (!wynikSzukania.znaleziono) {
throw new Error('Nie znaleziono cyfry na stronie karty. Widzę: ' + wynikSzukania.tekstStrony);
}
staraKwota = wynikSzukania.kwota;
nowaKwota = staraKwota + zmiana;
await page.click('[data-cel-klikniecia="true"]');
await new Promise(r => setTimeout(r, 1500));
await browser.close();
// Wysłanie potwierdzenia e-mail po udanej transakcji
await wyslijPotwierdzenieEmail(email, zmiana, staraKwota, nowaKwota);
res.json({ sukces: true, stara: staraKwota, nowa: nowaKwota });
} catch (err) {
if (browser) await browser.close();
res.json({ sukces: false, blad: err.message });
}
});
const LINK_KONTA_GITHUB = 'https://raw.githubusercontent.com/piteroo774/bank-podworko/refs/heads/main/konta-blik.json';

async function wczytajKontaZGitHuba() {
  const odp = await fetch(LINK_KONTA_GITHUB + '?t=' + Date.now());
  if (!odp.ok) return [];
  return await odp.json();
}

async function zmienSaldoNaStronie(urlKarty, zmiana) {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    let krok = 0;
    let staraKwota = 0;
    let nowaKwota = 0;

    page.on('dialog', async dialog => {
      krok++;
      if (krok === 1) await dialog.accept('bank-podwórko.pay');
      else if (krok === 2) await dialog.accept(String(nowaKwota));
      else await dialog.accept();
    });

    await page.goto(urlKarty, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 1500));

    const wynik = await page.evaluate(() => {
      const wszystkie = Array.from(document.querySelectorAll('td, div, span, p, h1, h2, h3, button, a'));
      for (const el of wszystkie) {
        if (el.children.length === 0) {
          const tekst = el.innerText.trim();
          if (!isNaN(Number(tekst)) && tekst !== '') {
            el.setAttribute('data-cel-klikniecia', 'true');
            return { ok: true, kwota: parseFloat(tekst) };
          }
        }
      }
      return { ok: false };
    });

    if (!wynik.ok) throw new Error('Nie znaleziono cyfry na stronie karty.');
    staraKwota = wynik.kwota;
    nowaKwota = staraKwota + zmiana;

    await page.click('[data-cel-klikniecia="true"]');
    await new Promise(r => setTimeout(r, 1500));
    await browser.close();
    return { stara: staraKwota, nowa: nowaKwota };
  } catch (e) {
    if (browser) await browser.close();
    throw e;
  }
}

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.post('/api/blik/logowanie', async (req, res) => {
  const { imieNazwisko, haslo } = req.body;
  const konta = await wczytajKontaZGitHuba();
  const konto = konta.find(
    k => k.imieNazwisko.toLowerCase() === (imieNazwisko || '').trim().toLowerCase() && k.haslo === haslo
  );
  if (!konto) {
    return res.json({ sukces: false, komunikat: 'Idź do banku podwórko i zrób konto blik' });
  }
  res.json({ sukces: true, imieNazwisko: konto.imieNazwisko });
});

app.post('/api/blik/przelew', async (req, res) => {
  const { imieNazwisko, haslo, kwota, telefonOdbiorcy } = req.body;
  const ile = Math.abs(parseFloat(kwota));
  if (isNaN(ile) || ile <= 0) {
    return res.json({ sukces: false, blad: 'Wpisz poprawną kwotę.' });
  }

  const konta = await wczytajKontaZGitHuba();
  const nadawca = konta.find(
    k => k.imieNazwisko.toLowerCase() === (imieNazwisko || '').trim().toLowerCase() && k.haslo === haslo
  );
  if (!nadawca) {
    return res.json({ sukces: false, blad: 'Idź do banku podwórko i zrób konto blik' });
  }

  const czystyTelefon = (telefonOdbiorcy || '').replace(/\s+/g, '');
  const odbiorca = konta.find(k => k.telefon.replace(/\s+/g, '') === czystyTelefon);
  if (!odbiorca) {
    return res.json({ sukces: false, blad: 'Nie ma takiego konta' });
  }

  try {
    const wynikNadawcy = await zmienSaldoNaStronie(nadawca.linkKarty, -ile);
    await zmienSaldoNaStronie(odbiorca.linkKarty, ile);
    res.json({ sukces: true, stara: wynikNadawcy.stara, nowa: wynikNadawcy.nowa });
  } catch (e) {
    res.json({ sukces: false, blad: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Serwer działa na porcie ' + PORT));
