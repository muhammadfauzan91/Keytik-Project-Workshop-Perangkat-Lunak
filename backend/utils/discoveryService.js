const dgram = require('dgram');
const { getPrimaryLocalIP } = require('./network');

const DISCOVERY_PORT = 5002;

/**
 * Layanan UDP Auto-Discovery KEYTIK
 * Memungkinkan aplikasi mobile Flutter mendeteksi IP laptop secara otomatis
 * tanpa perlu pengguna mengetik alamat IP secara manual setiap kali IP berganti.
 */
class DiscoveryService {
  constructor(apiPort = 5000) {
    this.apiPort = apiPort;
    this.server = null;
    this.beaconInterval = null;
  }

  start() {
    try {
      this.server = dgram.createSocket({ type: 'udp4', reuseAddr: true });

      this.server.on('error', (err) => {
        // Jangan crash server jika port 5002 sedang digunakan
        console.warn(`[DiscoveryService] UDP Socket warning: ${err.message}`);
      });

      this.server.on('message', (msg, rinfo) => {
        const text = msg.toString().trim();
        // Jika menerima ping pencarian dari aplikasi mobile
        if (text === 'KEYTIK_DISCOVER' || text.startsWith('KEYTIK_DISCOVER')) {
          const primaryIp = getPrimaryLocalIP();
          const response = JSON.stringify({
            app: 'keytik-server',
            ip: primaryIp,
            port: this.apiPort,
            baseUrl: `http://${primaryIp}:${this.apiPort}/api`
          });

          const replyBuffer = Buffer.from(response);
          this.server.send(replyBuffer, 0, replyBuffer.length, rinfo.port, rinfo.address, (sendErr) => {
            if (!sendErr) {
              console.log(`[DiscoveryService] 📡 Menjawab discovery dari client mobile di ${rinfo.address}:${rinfo.port}`);
            }
          });
        }
      });

      this.server.on('listening', () => {
        try {
          this.server.setBroadcast(true);
        } catch (_) {}
        const addr = this.server.address();
        console.log(`[DiscoveryService] 📻 Layanan auto-discovery aktif di UDP port ${addr.port}`);

        // Broadcast beacon periodik setiap 4 detik
        this.beaconInterval = setInterval(() => {
          this.broadcastBeacon();
        }, 4000);
      });

      this.server.bind(DISCOVERY_PORT);
    } catch (error) {
      console.warn(`[DiscoveryService] Gagal memulai UDP discovery: ${error.message}`);
    }
  }

  broadcastBeacon() {
    if (!this.server) return;
    try {
      const primaryIp = getPrimaryLocalIP();
      const message = JSON.stringify({
        app: 'keytik-server',
        ip: primaryIp,
        port: this.apiPort,
        baseUrl: `http://${primaryIp}:${this.apiPort}/api`
      });

      const buffer = Buffer.from(message);
      this.server.send(buffer, 0, buffer.length, DISCOVERY_PORT, '255.255.255.255');
    } catch (_) {
      // Abaikan error socket saat jaringan beralih
    }
  }

  stop() {
    if (this.beaconInterval) clearInterval(this.beaconInterval);
    if (this.server) {
      try {
        this.server.close();
      } catch (_) {}
    }
  }
}

module.exports = DiscoveryService;
