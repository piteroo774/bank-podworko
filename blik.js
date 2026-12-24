const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const BAZA = path.join(__dirname, 'konta.json');

function czytaj() {
  if (!fs.existsSync(BAZA)) return [];
  return JSON.parse(fs.readFileSync(BAZA, 'utf8'));
}

function zapisz(lista) {
  fs.writeFileSync(BAZA, JSON.stringify(lista, null, 2));
}

async function zmienSaldo(link, zmiana) {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  try {
    const page = await browser.newPage();
    let krok = 0;
    let stara = 0;
    let nowa = 0;

    page.on('dialog', async dialog => {
      krok++;
      if (krok === 1) await dialog.accept('bank-podwórko.pay');
      else if (krok === 2) await dialog.accept(String(nowa));
      else await dialog.accept();
    });

    await page.goto(link, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 1500));

    const wynik = await page.evaluate(() => {
      const lista = Array.from(document.querySelectorAll('td, div, span, p, h1, h2, h3, button, a'));
      for (const el of lista) {
        if (el.children.length === 0) {
          const t = el.innerText.trim();
          if (t !== '' && !isNaN(Number(t))) {
            el.setAttribute('data-cel', '1');
            return { ok: true, kwota: parseFloat(t) };
          }
        }
      }
      return { ok: false };
    });

    if (!wynik.ok) throw new Error('Nie znaleziono cyfry na karcie.');
    stara = wynik.kwota;
    nowa = stara + zmiana;

    await page.click('[data-cel="1"]');
    await new Promise(r => setTimeout(r, 1500));
    return { stara, nowa };
  } finally {
    await browser.close();
  }
}

const STRONA = `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>BLIK Podwórko</title>
  <style>
    body { font-family: Arial, sans-serif; background: #87CEFA; text-align: center; padding: 20px; margin: 0; }
    .box { background: #98FB98; border: 6px solid #006400; border-radius: 22px; max-width: 340px; margin: 15px auto; padding: 18px; }
    input, button { width: 92%; padding: 11px; margin: 6px 0; border-radius: 10px; font-size: 16px; box-sizing: border-box; }
    input { border: 2px solid #006400; }
    button { background: #006400; color: white; border: none; font-weight: bold; cursor: pointer; }
    #info { font-weight: bold; margin-top: 10px; color: #003300; }
  </style>
</head>
<body>
  <div class="box">
    <h2>Załóż konto BLIK</h2>
    <input id="r-imie" placeholder="Imię i nazwisko">
    <input id="r-tel" type="tel" placeholder="Numer telefonu">
    <input id="r-haslo" type="password" placeholder="Hasło">
    <input id="r-link" placeholder="Link karty (.netlify.app)">
    <button onclick="zaloz()">Zapisz konto</button>
  </div>
  <div class="box">
    <h2>Przelew BLIK</h2>
    <div id="krok1">
      <input id="l-imie" placeholder="Imię i nazwisko">
      <input id="l-haslo" type="password" placeholder="Hasło">
      <button onclick="wejdz()">Dalej</button>
    </div>
    <div id="krok2" style="display:none;">
      <input id="kwota" type="number" inputmode="decimal" placeholder="Ile pieniędzy?">
      <input id="odbiorca" type="tel" placeholder="Numer telefonu odbiorcy">
      <button onclick="wyslij()">Zatwierdź</button>
    </div>
    <div id="info"></div>
  </div>
  <script>
    let imie = '', haslo = '';
    async function post(url, body) {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return r.json();
    }
    async function zaloz() {
      const w = await post('/blik/zaloz', {
        imie: document.getElementById('r-imie').value,
        tel: document.getElementById('r-tel').value,
        haslo: document.getElementById('r-haslo').value,
        link: document.getElementById('r-link').value
      });
      document.getElementById('info').innerText = w.tekst;
    }
    async function wejdz() {
      imie = document.getElementById('l-imie').value;
      haslo = document.getElementById('l-haslo').value;
      const w = await post('/blik/wejdz', { imie, haslo });
      document.getElementById('info').innerText = w.tekst;
      if (w.ok) {
        document.getElementById('krok1').style.display = 'none';
        document.getElementById('krok2').style.display = 'block';
      }
    }
    async function wyslij() {
      document.getElementById('info').innerText = 'Wysyłanie...';
      const w = await post('/blik/wyslij', {
        imie,
        haslo,
        kwota: document.getElementById('kwota').value,
        tel: document.getElementById('odbiorca').value
      });
      document.getElementById('info').innerText = w.tekst;
    }
  </script>
</body>
</html>`;

module.exports = function (app) {
  app.get('/blik', (req, res) => res.send(STRONA));

  app.post('/blik/zaloz', (req, res) => {
    const imie = (req.body.imie || '').trim();
    const tel = (req.body.tel || '').replace(/\s+/g, '');
    const haslo = req.body.haslo || '';
    const link = (req.body.link || '').trim();
    if (!imie || !tel || !haslo || !link.includes('.netlify.app')) {
      return res.json({ ok: false, tekst: 'Wpisz wszystkie pola i link .netlify.app' });
    }
    const lista = czytaj();
    if (lista.some(k => k.tel === tel || k.imie.toLowerCase() === imie.toLowerCase())) {
      return res.json({ ok: false, tekst: 'Takie konto już istnieje' });
    }
    lista.push({ imie, tel, haslo, link });
    zapisz(lista);
    res.json({ ok: true, tekst: 'Konto zapisane!' });
  });

  app.post('/blik/wejdz', (req, res) => {
    const imie = (req.body.imie || '').trim().toLowerCase();
    const haslo = req.body.haslo || '';
    const konto = czytaj().find(k => k.imie.toLowerCase() === imie && k.haslo === haslo);
    if (!konto) {
      return res.json({ ok: false, tekst: 'Idź do banku podwórko i zrób konto blik' });
    }
    res.json({ ok: true, tekst: 'Zalogowano: ' + konto.imie });
  });

  app.post('/blik/wyslij', async (req, res) => {
    const imie = (req.body.imie || '').trim().toLowerCase();
    const haslo = req.body.haslo || '';
    const tel = (req.body.tel || '').replace(/\s+/g, '');
    const ile = Math.abs(parseFloat(req.body.kwota));
    if (isNaN(ile) || ile <= 0) {
      return res.json({ ok: false, tekst: 'Wpisz poprawną kwotę' });
    }
    const lista = czytaj();
    const nadawca = lista.find(k => k.imie.toLowerCase() === imie && k.haslo === haslo);
    if (!nadawca) {
      return res.json({ ok: false, tekst: 'Idź do banku podwórko i zrób konto blik' });
    }
    const odbiorca = lista.find(k => k.tel === tel);
    if (!odbiorca) {
      return res.json({ ok: false, tekst: 'Nie ma takiego konta' });
    }
    try {
      const wynik = await zmienSaldo(nadawca.link, -ile);
      await zmienSaldo(odbiorca.link, ile);
      res.json({ ok: true, tekst: 'GOTOWE! (' + wynik.stara + ' -> ' + wynik.nowa + ')' });
    } catch (e) {
      res.json({ ok: false, tekst: e.message });
    }
  });
};
