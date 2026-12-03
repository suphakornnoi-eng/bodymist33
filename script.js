/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   แต่ละส่วนจะทำงานเฉพาะเมื่อพบ element ของหน้านั้นๆ
   ========================================================== */

const ORDER_API_URL =
  'https://script.google.com/macros/s/AKfycbx-mOOCPk5f2VkE157v2zR3Y7ooDCs-QhQu2f3B3d6cpuFU_2eGYZDltf3R4P6_ykRw/exec';

const ORDERS_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQVti6CB5LVIvAlUVs_MPRB8bc5IdY9B9g4RPIpcCAY6tamkfYGb1DF7yaVxC2HQ1E9nYrBlSvkjJ8Z/pub?gid=0&single=true&output=csv';

const MOODS = [
  { key: 'all',       label: 'ทั้งหมด' },
  { key: 'fresh',     label: 'Fresh' },
  { key: 'sweet',     label: 'Sweet' },
  { key: 'confident', label: 'Confident' },
  { key: 'romance',   label: 'Romance' }
];

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('product-list')) initProductPage();
  if (document.getElementById('orderForm'))    initOrderPage();
  if (document.querySelector('#ordersTable tbody')) initAdminPage();
});

/* ==========================================================
   1) หน้าสินค้า (product.html)
   ========================================================== */
function initProductPage() {
  const filterBar = document.getElementById('filter-bar');
  const listEl    = document.getElementById('product-list');

  const params = new URLSearchParams(window.location.search);
  const urlMood = (params.get('mood') || 'all').toLowerCase();
  let activeMood = MOODS.some(m => m.key === urlMood) ? urlMood : 'all';
  let products = [];

  function renderFilters() {
    if (!filterBar) return;
    filterBar.innerHTML = '';
    MOODS.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (m.key === activeMood ? ' is-active' : '');
      btn.dataset.mood = m.key;

      if (m.key !== 'all') {
        const dot = document.createElement('span');
        dot.className = 'mood-dot';
        dot.dataset.mood = m.key;
        btn.appendChild(dot);
      }
      btn.appendChild(document.createTextNode(m.label));

      btn.addEventListener('click', () => {
        activeMood = m.key;
        renderFilters();
        renderProducts();
        // อัปเดต URL ให้แชร์/รีเฟรชแล้วยังกรองเหมือนเดิม
        const url = new URL(window.location.href);
        if (m.key === 'all') url.searchParams.delete('mood');
        else url.searchParams.set('mood', m.key);
        history.replaceState(null, '', url);
      });
      filterBar.appendChild(btn);
    });
  }

  function buildOrderLink(p) {
    const itemName = p.size ? `${p.name} ${p.size}` : p.name;
    const q = new URLSearchParams({ item: itemName, price: String(p.price) });
    return `order.html?${q.toString()}`;
  }

  function createCard(p) {
    const card = document.createElement('article');
    card.className = 'card';
    card.dataset.mood = p.mood;

    // รูป
    const media = document.createElement('div');
    media.className = 'card-media';
    const img = document.createElement('img');
    img.src = p.image;
    img.alt = p.name;
    img.loading = 'lazy';
    img.addEventListener('error', () => { img.style.display = 'none'; });
    media.appendChild(img);

    // เนื้อหา
    const body = document.createElement('div');
    body.className = 'card-body';

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const dot = document.createElement('span');
    dot.className = 'mood-dot';
    meta.appendChild(dot);
    meta.appendChild(document.createTextNode(
      p.mood.charAt(0).toUpperCase() + p.mood.slice(1) + (p.size ? ` · ${p.size}` : '')
    ));

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = p.name;

    const foot = document.createElement('div');
    foot.className = 'card-foot';

    const price = document.createElement('span');
    price.className = 'price';
    price.textContent = Number(p.price).toLocaleString('th-TH');
    const unit = document.createElement('small');
    unit.textContent = 'บาท';
    price.appendChild(unit);

    const buy = document.createElement('a');
    buy.className = 'btn btn--accent';
    buy.href = buildOrderLink(p);
    buy.textContent = 'สั่งซื้อ';

    foot.append(price, buy);
    body.append(meta, title, foot);
    card.append(media, body);
    return card;
  }

  function renderProducts() {
    const items = activeMood === 'all'
      ? products
      : products.filter(p => p.mood === activeMood);

    listEl.innerHTML = '';
    if (items.length === 0) {
      listEl.innerHTML = '<p>ยังไม่มีสินค้าในหมวดนี้</p>';
      return;
    }
    items.forEach(p => listEl.appendChild(createCard(p)));
  }

  renderFilters();

  fetch('products.json')
    .then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(data => {
      products = data;
      renderProducts();
    })
    .catch(err => {
      console.error(err);
      listEl.innerHTML = '<p>โหลดข้อมูลสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง</p>';
    });
}

/* ==========================================================
   2) หน้าสั่งซื้อ (order.html)
   ========================================================== */
function initOrderPage() {
  const form = document.getElementById('orderForm');
  const params = new URLSearchParams(window.location.search);

  // เติมค่าจาก URL ลงฟอร์มทันที — ต้องเติมทั้ง items และ total
  const itemsInput = document.getElementById('items');
  const totalInput = document.getElementById('total');
  const item  = params.get('item');
  const price = params.get('price');

  if (itemsInput && item  !== null) itemsInput.value = item;
  if (totalInput && price !== null) totalInput.value = price;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const payload = {
      customerName: document.getElementById('customerName').value.trim(),
      contact:      document.getElementById('contact').value.trim(),
      items:        document.getElementById('items').value.trim(),
      total:        document.getElementById('total').value.trim(),
      note:         document.getElementById('note').value.trim()
    };

    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true; // กันกดซ้ำ

    fetch(ORDER_API_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
    .then(() => { window.location.href = 'thankyou.html'; })
    .catch(error => {
      console.error(error);
      alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      if (submitBtn) submitBtn.disabled = false;
    });
  });
}

/* ==========================================================
   3) หน้าแอดมิน (admin.html)
   ========================================================== */

// แปลง CSV เป็น array ของแถว (รองรับ "ข้อความมี, คอมมา", "" แทน " และขึ้นบรรทัดใหม่ในเซลล์)
function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); // ตัด BOM

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }

  // ตัดแถวว่างทิ้ง
  return rows.filter(r => r.some(cell => cell.trim() !== ''));
}

function initAdminPage() {
  const tbody = document.querySelector('#ordersTable tbody');

  function showMessage(msg) {
    tbody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.textContent = msg;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  showMessage('กำลังโหลดข้อมูล...');

  fetch(ORDERS_CSV_URL, { cache: 'no-store' })
    .then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    })
    .then(text => {
      const rows = parseCSV(text);
      rows.shift(); // ตัดแถวหัวตาราง

      if (rows.length === 0) {
        showMessage('ยังไม่มีรายการสั่งซื้อ');
        return;
      }

      // ชีตเพิ่มแถวใหม่ต่อท้ายเสมอ → กลับลำดับให้รายการล่าสุดขึ้นก่อน
      rows.reverse();

      tbody.innerHTML = '';
      rows.forEach(r => {
        const tr = document.createElement('tr');
        // คอลัมน์: วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ
        for (let i = 0; i < 6; i++) {
          const td = document.createElement('td');
          td.textContent = (r[i] || '').trim(); // textContent กัน HTML แปลกปลอมจากลูกค้า
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
    })
    .catch(err => {
      console.error(err);
      showMessage('โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง');
    });
}
