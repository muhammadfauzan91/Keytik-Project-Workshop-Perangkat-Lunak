const os = require('os');

/**
 * Mendapatkan daftar seluruh antarmuka jaringan IPv4 non-internal
 * (Wi-Fi, LAN/Ethernet, Hotspot)
 * @returns {Array<{ interface: string, address: string, netmask: string, priority: number }>}
 */
const getLocalIPv4List = () => {
  const nets = os.networkInterfaces();
  const results = [];

  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      // Hanya ambil alamat IPv4 non-internal (bukan 127.0.0.1)
      if (net.family === 'IPv4' && !net.internal) {
        const isWifi = /wi-fi|wlan|wireless/i.test(name);
        const isEthernet = /ethernet|eth|lan/i.test(name);
        const isVirtual = /virtual|vmware|vbox|wsl|loopback|tailscale|hyper-v/i.test(name);

        results.push({
          interface: name,
          address: net.address,
          netmask: net.netmask,
          // Prioritas: Wi-Fi (3), Ethernet fisik (2), adapter lain (1), virtual adapter (0)
          priority: isVirtual ? 0 : (isWifi ? 3 : (isEthernet ? 2 : 1))
        });
      }
    }
  }

  // Urutkan berdasarkan prioritas tertinggi
  results.sort((a, b) => b.priority - a.priority);
  return results;
};

/**
 * Mendapatkan alamat IPv4 lokal utama laptop yang terhubung ke jaringan (Wi-Fi / LAN)
 * @returns {string}
 */
const getPrimaryLocalIP = () => {
  const list = getLocalIPv4List();
  return list.length > 0 ? list[0].address : 'localhost';
};

module.exports = {
  getLocalIPv4List,
  getPrimaryLocalIP
};
