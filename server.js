const express = require('express');
const puppeteer = require('puppeteer');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(__dirname));

app.get('/', (req, res) => res.sendFile(__dirname + '/terminal.html'));

let ustawionaKwota = null;
let listaKodow = [];
let podgladKlatka = null;
let kolejkaKomend = [];

app.get('/kwota-terminala', (req, res) => {
  res.json({ kwota: ustawionaKwota });
});

app.post('/kwota-terminala', (req, res) => {
  const liczba = parseFloat(req.body.kwota);
  if (isNaN(liczba) || liczba === 0) {
    ustawionaKwota = null;
    return res.json({ ok: true, kwota: null });
  }
  ustawionaKwota = liczba;
  res.json({ ok: true, kwota: ustawionaKwota });
});

app.post('/zdalny/klatka', (req, res) => {
  podgladKlatka = req.body.obraz || null;
  const doWykonania = kolejkaKomend;
  kolejkaKomend = [];
  res.json({ komendy: doWykonania });
});

app.get('/zdalny/klatka', (req, res) => {
  res.json({ obraz: podgladKlatka });
});

app.post('/zdalny/komenda', (req, res) => {
  if (req.body && req.body.typ) {
    kolejkaKomend.push(req.body);
  }
  res.json({ ok: true });
});

app.get('/kody', (req, res) => {
  res.json(listaKodow);
});

app.post('/kody', (req, res) => {
  const kod = String(req.body.kod || '').trim();
  const kwota = parseFloat(req.body.kwota);
  if (!kod || isNaN(kwota) || kwota <= 0) {
    return res.json({ ok: false });
  }
  listaKodow.push({ id: Date.now() + Math.random(), kod, kwota });
  res.json({ ok: true });
});

app.delete('/kody/:id', (req, res) => {
  const id = Number(req.params.id);
  listaKodow = listaKodow.filter(item => item.id !== id);
  res.json({ ok: true });
});

app.post('/wykonaj', async (req, res) => {
  const { url, zmiana } = req.body;
  let browser;

  try {
    browser = await puppeteer.launch({
      headless: 'new',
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
      } else if (krokDialogu === 2) {
        await dialog.accept(String(nowaKwota));
      } else {
        await dialog.accept();
      }
    });

    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 1500));

    const linkDoKarty = await page.evaluate(() => {
      const tekst = document.body.innerText;
      const reg = new RegExp('https?://[a-zA-Z0-9-]+\\.netlify\\.app?', 'i');
      const dopasowanie = tekst.match(reg);
      if (dopasowanie) {
        let znaleziony = dopasowanie[0];
        if (znaleziony.endsWith('.netlify.ap')) {
          znaleziony += 'p';
        }
        return znaleziony;
      }
      const linkHref = Array.from(document.querySelectorAll('a')).find(
        a => a.href && a.href.includes('.netlify.app')
      );
      return linkHref ? linkHref.href : null;
    });

    if (linkDoKarty && !page.url().includes('.netlify.app')) {
      await page.goto(linkDoKarty, { waitUntil: 'networkidle2', timeout: 30000 });
      await new Promise(r => setTimeout(r, 1500));
    }

    const wynikSzukania = await page.evaluate(() => {
      const wszystkie = Array.from(
        document.querySelectorAll('td, div, span, p, h1, h2, h3, button, a')
      );
      for (const el of wszystkie) {
        if (el.children.length === 0) {
          const tekst = el.innerText.trim();
          if (tekst !== '' && !isNaN(Number(tekst))) {
            el.setAttribute('data-cel-klikniecia', 'true');
            return { znaleziono: true, kwota: parseFloat(tekst) };
          }
        }
      }
      return {
        znaleziono: false,
        tekstStrony: document.body.innerText.slice(0, 120)
      };
    });

    if (!wynikSzukania.znaleziono) {
      throw new Error(
        'Nie znaleziono cyfry na stronie karty. Widzę: ' + wynikSzukania.tekstStrony
      );
    }

    staraKwota = wynikSzukania.kwota;
    nowaKwota = staraKwota + Number(zmiana);

    await page.click('[data-cel-klikniecia="true"]');
    await new Promise(r => setTimeout(r, 1500));

    await browser.close();
    res.json({ sukces: true, stara: staraKwota, nowa: nowaKwota });
  } catch (err) {
    if (browser) await browser.close();
    res.json({ sukces: false, blad: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Serwer działa na porcie ' + PORT));
