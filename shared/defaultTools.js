const defaultTools = [
  { id: 'openvas',    name: 'OpenVAS',     remotePort: 9392,  localPort: 9392,  protocol: 'https', path: '/',        category: 'scanner'  },
  { id: 'metasploit', name: 'Metasploit',  remotePort: 55553, localPort: 55553, protocol: 'https', path: '/',        category: 'exploit'  },
  { id: 'burpsuite',  name: 'Burp Suite',  remotePort: 8080,  localPort: 8080,  protocol: 'http',  path: '/',        category: 'proxy'    },
  { id: 'bloodhound', name: 'BloodHound',  remotePort: 7474,  localPort: 7474,  protocol: 'http',  path: '/browser', category: 'recon'    },
  { id: 'nessus',     name: 'Nessus',      remotePort: 8834,  localPort: 8834,  protocol: 'https', path: '/',        category: 'scanner'  },
  { id: 'juiceshop',  name: 'Juice Shop',  remotePort: 3000,  localPort: 3000,  protocol: 'http',  path: '/',        category: 'target'   },
  { id: 'faraday',    name: 'Faraday',     remotePort: 5985,  localPort: 5985,  protocol: 'http',  path: '/',        category: 'vulnmgmt' },
  { id: 'wifite',     name: 'Wifite Web',  remotePort: 8888,  localPort: 8888,  protocol: 'http',  path: '/',        category: 'wireless' },
  { id: 'xpra',       name: 'Xpra',        remotePort: 14500, localPort: 14500, protocol: 'http',  path: '/',        category: 'recon',   uiType: 'web' },
];

module.exports = { defaultTools };
