const fs = require('fs');
const files = ['index.html', 'shop.html', 'producto.html', 'descubrimiento.html'];
files.forEach(f => {
  const p = './public/' + f;
  if (fs.existsSync(p)) {
    let c = fs.readFileSync(p, 'utf8');
    if (!c.includes('chat-widget.js')) {
      c = c.replace('</body>', '<script src="/js/chat-widget.js"></script>\n</body>');
      fs.writeFileSync(p, c);
      console.log('Injected in ' + f);
    }
  }
});
