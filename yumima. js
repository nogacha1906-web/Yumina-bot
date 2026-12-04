const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys')
const pino = require('pino')
const qrcode = require('qrcode-terminal')
async function start(){
  const { version } = await fetchLatestBaileysVersion()
  const { state, saveCreds } = await useMultiFileAuthState('session-yumina')
  const sock = makeWASocket({ version, auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: false, browser: ['Yumina','Chrome','120.0.0.0'] })
  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', (u) => {
    if(u.qr){ console.log('SCAN QR INI'); qrcode.generate(u.qr, { small: true }) }
    if(u.connection==='open') console.log('YUMINA ONLINE!')
  })
  if(!sock.authState.creds.registered){
    setTimeout(async()=>{
      let code = await sock.requestPairingCode('6289671478220')
      console.log('KODE PAIRING AA: '+code)
    }, 8000)
  }
}
start()
