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
        <script src="https://unpkg.com"></script>
        <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 20px; background: #121212; color: white; }
            input { font-size: 26px; padding: 12px; width: 220px; text-align: center; border-radius: 10px; border: 2px solid #00ff88; margin-bottom: 15px; }
            #reader { max-width: 400px; margin: 0 auto; border-radius: 10px; overflow: hidden; }
            #status { font-size: 24px; font-weight: bold; margin-top: 20px; color: #00ff88; min-height: 35px; }
        </style>
    </head>
    <body>
        <h2>🏦 bank-podwórko.pay</h2>
        <input type="number" id="kwota" placeholder="np. -5 lub 20">
        <div id="reader"></div>
        <div id="status"></div>

        <script>
            let blokada = false;

            async function poZeskanowaniu(zeskanowanyLink) {
                if (blokada) return;
                const kwota = document.getElementById('kwota').value;
                const status = document.getElementById('status');

                if (!kwota || kwota == 0) {
                    status.style.color = '#ff4d4d';
                    status.innerText = '⚠️ Najpierw wpisz kwotę!';
                    return;
                }

                if (!zeskanowanyLink.includes('.netlify.app')) {
                    status.style.color = '#ff4d4d';
                    status.innerText = '❌ To nie jest link .netlify.app!';
                    return;
                }

                blokada = true;
                status.style.color = '#ffaa00';
                status.innerText = '⏳ Przetwarzam w tle...';

                try {
                    const odp = await fetch('/wykonaj', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ url: zeskanowanyLink, zmiana: parseFloat(kwota) })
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

        await page.goto(url, { waitUntil: 'networkidle2' });

        staraKwota = await page.evaluate(() => {
            const komorka = document.querySelector('td') || document.body;
            const dopasowanie = komorka.innerText.match(/-?\d+(\.\d+)?/);
            return dopasowanie ? parseFloat(dopasowanie[0]) : 0;
        });

        nowaKwota = staraKwota + zmiana;

        await page.click('td');
        await new Promise(r => setTimeout(r, 1000));

        await browser.close();
        res.json({ sukces: true, stara: staraKwota, nowa: nowaKwota });

    } catch (err) {
        if (browser) await browser.close();
        res.json({ sukces: false, blad: err.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Serwer działa na porcie ' + PORT));

