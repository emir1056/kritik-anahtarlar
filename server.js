const express = require('express');
const mongoose = require('mongoose');
const fs = require('fs');

const app = express();
app.use(express.json());

// Senin hazırladığın bağlantı adresi
const MONGO_URI = 'mongodb+srv://projeadmin123:proje2026@cluster0.zp4w4uo.mongodb.net/kirik_anahtarlar';

mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('[+] MongoDB bağlantısı başarılı.');
    await seedUsers();
  })
  .catch(err => console.error('[-] MongoDB bağlantı hatası:', err));

const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true },
  password: { type: String, required: true },
  resetToken: { type: String, default: null }
});

const User = mongoose.model('User', userSchema);

async function seedUsers() {
  const adminExists = await User.findOne({ username: 'admin' });
  if (!adminExists) {
    await User.create({ username: 'admin', password: 'CokGizliAdminSifresi2026!' });
    console.log('[+] Hedef kullanıcı oluşturuldu -> admin');
  }
  const testExists = await User.findOne({ username: 'testuser' });
  if (!testExists) {
    await User.create({ username: 'testuser', password: '123456' });
    console.log('[+] Test kullanıcısı oluşturuldu -> testuser');
  }
}

app.use((req, res, next) => {
  const logEntry = `${req.ip} - [${new Date().toISOString()}] "${req.method} ${req.url}" Body: ${JSON.stringify(req.body)}\n`;
  fs.appendFileSync('access.log', logEntry);
  next();
});

// ZAFİYET 1: NoSQL Injection (/login)
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username: username, password: password });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Kullanıcı adı veya parola hatalı.' });
    }
    res.cookie('session_id', `sess_${user.username}_${Date.now()}`, { httpOnly: false });
    return res.status(200).json({
      success: true,
      message: `Hoş geldin ${user.username}! Giriş başarılı.`,
      user: user.username
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ZAFİYET 2: Zayıf Rastgelelik (/forgot-password & /reset-password)
app.post('/forgot-password', async (req, res) => {
  const { username } = req.body;
  try {
    const user = await User.findOne({ username: String(username) });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Kullanıcı bulunamadı.' });
    }
    const weakToken = Date.now().toString();
    user.resetToken = weakToken;
    await user.save();

    if (user.username === 'admin') {
      return res.status(200).json({
        success: true,
        message: 'Parola sıfırlama kodu admin e-posta adresine gönderildi.'
      });
    }
    return res.status(200).json({
      success: true,
      message: 'Parola sıfırlama tokenı üretildi.',
      resetToken: weakToken
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/reset-password', async (req, res) => {
  const { username, token, newPassword } = req.body;
  try {
    const user = await User.findOne({ username: String(username), resetToken: String(token) });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Geçersiz veya süresi dolmuş token!' });
    }
    user.password = String(newPassword);
    user.resetToken = null;
    await user.save();
    return res.status(200).json({
      success: true,
      message: `${user.username} hesabının parolası başarıyla güncellendi! Oturum devralındı.`
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`[+] Zafiyetli sunucu http://localhost:${PORT} adresinde çalışıyor...`);
});