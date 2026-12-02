# Apex Circuit

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/xavier015869/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/xavier015869/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Balapan mobil 2D top-down di Sirkuit Sinar: sirkuit tertutup dengan tikungan tajam, S-curve, dan hairpin, 3 lap melawan 3 rival AI. Pilih satu dari tiga mobil — KOMET yang lincah, FALCON yang seimbang, atau TITAN yang tercepat di trek lurus — lalu kejar garis finish kotak-kotak. Rem lebih awal sebelum tikungan, jangan keluar ke rumput, dan manfaatkan drift di tikungan.

## Cara main

- **↑ / W** gas, **↓ / S** rem, **← → / A D** setir, **R** restart, **P** jeda
- Menu: klik kartu mobil (klik kedua pada kartu yang sama langsung balapan), atau geser dengan ← → lalu tekan Enter
- HUD selalu menampilkan lap (1/3), kecepatan km/h, posisi (P1/4), waktu balapan, dan best lap
- Suara mesin, selip, dan bip checkpoint disintesis dengan WebAudio — tanpa file audio

## Run it

```sh
node serve.ts
```

Lalu buka http://localhost:8080 di desktop Chrome. Game berjalan penuh dari file statis di `game/`, tanpa request jaringan.

## Struktur

- `game/index.html` — halaman game
- `game/src/config.js` — tuning, warna, dan definisi mobil
- `game/src/track.js` — spline sirkuit tertutup dan lookup posisi
- `game/src/cars.js` — state dan fisika mobil (drift, off-track, tabrakan)
- `game/src/rivals.js` — AI rival dengan rubber-banding
- `game/src/render.js` — gambar trek, mobil, dan layar menu/hasil
- `game/src/hud.js` — HUD balapan dan countdown
- `game/src/audio.js` — suara sintetis WebAudio
- `game/src/input.js` — keyboard dan mouse
- `game/src/shots.js` — scene screenshot deterministik (`?shot=start|play|end&seed=1`)
- `game/src/main.js` — boot, loop, dan state machine balapan
- `main.ts` — program entry yang menyalin `game/` + `screenshots/` dan menulis `dossier.json`
- `vendor/makefun-game.ts` — pustaka make.fun dari kit, tanpa perubahan

---

<sub>Entered on [make.fun](https://make.fun/?ref=9d3wsaqp&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

Coba make.fun juga lewat referral saya: https://make.fun/r/9d3wsaqp
