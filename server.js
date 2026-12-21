const express = require('express');
const puppeteer = require('puppeteer');
const app = express();

app.use(express.json());

app.get('/', (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html lang="pl">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>bank-podwórko.pay</title>
        <script src="https://unpkg.com/html5-qrcode"></script>
        <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 20px; background: #121212; color: white; }
            .tryb-box { display: flex; justify-content: center; gap: 10px; margin-bottom: 15px; }
            .btn-tryb { font-size: 20px; font-weight: bold; padding: 12px 20px; border: 2px solid #555; border-radius: 10px; background: #222; color: white; cursor: pointer; }
            .aktywny-plus { background: #00aa55; border-color: #00ff88; }
            .aktywny-minus { background: #cc2222; border-color: #ff4d4d; }
            input[type="number"] { font-size: 28px; padding: 12px; width: 220px; text-align: center; border-radius: 10px; border: 2px solid #00ff88; margin-bottom: 15px; display: block; margin-left: auto; margin-right: auto; }
            #reader { max-width: 400px; margin: 0 auto; border-radius: 10px; overflow: hidden; }
            #status { font-size: 22px; font-weight: bold; margin-top: 20px; color: #00ff88; min-height: 35px; }
        </style>
    </head>
    <body>
        <h2>🏦 Terminal bank podwórko</h2>
        
        <div class="tryb-box">
            <button id="btn-plus" class="btn-tryb aktywny-plus" onclick="ustawZnak(1)">➕ DODAJ</button>
            <button id="btn-minus" class="btn-tryb" onclick="ustawZnak(-1)">➖ ODEJMIJ</button>
        </div>

        <input type="number" inputmode="decimal" id="kwota" placeholder="Wpisz kwotę, np. 20">
        
        <div id="reader"></div>
        <div id="status"></div>

        <script>
            let blokada = false;
            let mnoznik = 1;

            function ustawZnak(znak) {
                mnoznik = znak;
                document.getElementById('btn-plus').className = znak === 1 ? 'btn-tryb aktywny-plus' : 'btn-tryb';
                document.getElementById('btn-minus').className = znak === -1 ? 'btn-tryb aktywny-minus' : 'btn-tryb';
            }

            async function poZeskanowaniu(zeskanowanyLink) {
                if (blokada) return;
                const wpisana = parseFloat(document.getElementById('kwota').value);
                const status = document.getElementById('status');

                if (isNaN(wpisana) || wpisana <= 0) {
                    status.style.color = '#ff4d4d';
                    status.innerText = '⚠️ Najpierw wpisz kwotę powyżej!';
                    return;
                }

                if (!zeskanowanyLink.startsWith('http')) {
                    status.style.color = '#ff4d4d';
                    status.innerText = '❌ To nie jest poprawny link!';
                    return;
                }

                blokada = true;
                const zmiana = Math.abs(wpisana) * mnoznik;
                status.style.color = '#ffaa00';
                status.innerText = '⏳ Łączę z kartą i przeliczam...';

                try {
                    const odp = await fetch('/wykonaj', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ url: zeskanowanyLink, zmiana: zmiana })
                    });
                    const wynik = await odp.json();

                    if (wynik.sukces) {
                        status.style.color = '#00ff88';
                        status.innerText = '✅ GOTOWE! (' + wynik.stara + ' ➔ ' + wynik.nowa + ')';
                        document.getElementById('kwota').value = '';
                    } else {
                        status.style.color = '#ff4d4d';
                        status.innerText = '❌ Błąd: ' + wynik.blad;
                    }
                } catch (e) {
                    status.style.color = '#ff4d4d';
                    status.innerText = '❌ Błąd połączenia z serwerem';
                }

                setTimeout(() => { blokada = false; }, 3000);
            }

            new Html5QrcodeScanner("reader", { fps: 10, qrbox: 250 }).render(poZeskanowaniu);
        </script>
    </body>
    </html>
    `);
});

app.post('/wykonaj', async (req, res) => {
    const { url, zmiana } = req.body;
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
            } else if (krokDialogu === 2) {
                await dialog.accept(String(nowaKwota));
            } else {
                await dialog.accept();
            }
        });

        // 1. Wejście w zeskanowany link
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
        await new Promise(r => setTimeout(r, 1500));

        // 2. Sprawdzenie, czy na stronie (wizytówce) jest ukryty link .netlify.app (lub .netlify.ap)
        const linkDoKarty = await page.evaluate(() => {
            const tekst = document.body.innerText;
            const dopasowanie = tekst.match(/https?:\/\/[a-zA-Z0-9-]+\.netlify\.app?/i);
            if (dopasowanie) {
                let znaleziony = dopasowanie[0];
                // Automatyczna poprawka, jeśli w wizytówce zabrakło drugiego 'p' (.netlify.ap -> .netlify.app)
                if (znaleziony.endsWith('.netlify.ap')) {
                    znaleziony += 'p';
                }
                return znaleziony;
            }
            const linkHref = Array.from(document.querySelectorAll('a')).find(a => a.href && a.href.includes('.netlify.app'));
            return linkHref ? linkHref.href : null;
        });

        // Jeśli jesteśmy na wizytówce i znaleźliśmy link do karty, wchodzimy w niego!
        if (linkDoKarty && !page.url().includes('.netlify.app')) {
            await page.goto(linkDoKarty, { waitUntil: 'networkidle2', timeout: 30000 });
            await new Promise(r => setTimeout(r, 1500));
        }

        // 3. Teraz jesteśmy już bezpośrednio na stronie z cyferką – szukamy liczby i klikamy
        const wynikSzukania = await page.evaluate(() => {
            const wszystkie = Array.from(document.querySelectorAll('td, div, span, p, h1, h2, h3, button, a'));
            for (const el of wszystkie) {
                if (el.children.length === 0) {
                    const tekst = el.innerText.trim();
                    if (/^-?\d+(\.\d+)?$/.test(tekst)) {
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
        res.json({ sukces: true, stara: staraKwota, nowa: nowaKwota });

    } catch (err) {
        if (browser) await browser.close();
        res.json({ sukces: false, blad: err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Serwer działa na porcie ' + PORT));
