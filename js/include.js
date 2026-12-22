// js/include.js

class HTMLInclude {
  static getPathInfo() {
    // 標準化路徑（兼容本地 Windows 反斜線與標準 URL 斜線）
    const pathname = window.location.pathname.replace(/\\/g, '/');
    const isSub = pathname.includes('/class/');
    const rootPrefix = isSub ? '../' : '';

    // 判斷是否為首頁 index.html
    const filename = pathname.substring(pathname.lastIndexOf('/') + 1);
    const isIndex = (filename === '' || filename === 'index.html' || pathname.endsWith('/'));

    return { isSub, rootPrefix, isIndex, filename };
  }

  static async loadComponent(containerId, filePath) {
    const container = document.getElementById(containerId);
    if (!container) {
      console.error(`找不到元素: ${containerId}`);
      return;
    }

    try {
      const response = await fetch(filePath);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const html = await response.text();
      container.innerHTML = html;

      const navbar = container.querySelector('[data-source="site"]');
      if (navbar) {
        await SiteData.hydrate(navbar, { reportError: false });
        this.fixNavbarLinks(container);
        try {
          await this.loadMaterials(container);
        } catch (error) {
          console.error('載入教材選單失敗:', error);
          const menu = container.querySelector('#course-materials');
          if (menu) {
            const status = document.createElement('li');
            status.className = 'nav-dropdown-link text-muted';
            status.textContent = '教材連結暫時無法載入';
            menu.replaceChildren(status);
          }
        }
      }

    } catch (error) {
      console.error('載入導航列失敗:', error);
      container.innerHTML = `
        <div class="home-notice" role="alert">
          載入導航列失敗，請重新整理頁面
        </div>
      `;
    } finally {
      container.classList.remove('loading');
    }
  }

  static async loadMaterials(container) {
    const menu = container.querySelector('#course-materials');
    if (!menu) return;

    const site = await SiteData.load('site');
    const semesters = [...new Set(site.materialCourses.map(id => id.split('-').slice(0, 2).join('-')))];
    const datasets = await Promise.all(semesters.map(semester => SiteData.load('courses/' + semester)));
    const courses = datasets.flatMap(dataset => dataset.courses);

    for (const id of site.materialCourses) {
      const course = courses.find(item => item.id === id);
      if (!course?.materialUrl) continue;
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'nav-dropdown-link';
      link.href = SiteData.assetUrl(course.materialUrl);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = id.split('-').slice(0, 2).join('-') + ' ' + course.title;
      li.append(link);
      menu.append(li);
    }
  }

  static fixNavbarLinks(container) {
    const { rootPrefix, isIndex } = this.getPathInfo();

    // 1. 修正 Logo 連結（圖片由資料載入器解析為網站根目錄）
    const logoLink = container.querySelector('.navbar-brand.navbar-logo');
    if (logoLink) {
      logoLink.setAttribute('href', rootPrefix + 'index.html');
    }

    // 2. 修正「歷代網研」連結路徑
    container.querySelectorAll('a[href="history.html"], a[href$="/history.html"]').forEach(a => {
      a.setAttribute('href', rootPrefix + 'history.html');
    });

    // 3. 處理「社團介紹」、「課程資訊」等區塊滾動/跨頁跳轉連結
    const scrollNavLinks = container.querySelectorAll('[data-scroll-nav]');
    scrollNavLinks.forEach(link => {
      const scrollIndex = link.getAttribute('data-scroll-nav');
      if (!isIndex) {
        // 非首頁的區塊連結指回首頁對應錨點。
        link.removeAttribute('data-scroll-nav');
        // 設定標準跳轉網址，指回首頁對應錨點
        link.setAttribute('href', `${rootPrefix}index.html?data-scroll-index=${scrollIndex}#${scrollIndex}`);
      } else {
        // 在首頁使用原生錨點跳轉。
        link.setAttribute('href', `#${scrollIndex}`);
      }
    });
  }

}

// 相容大寫小寫調用
const HTMLinclude = HTMLInclude;

// 頁面載入完成後自動加載導航列
document.addEventListener('DOMContentLoaded', function() {
  const { rootPrefix } = HTMLInclude.getPathInfo();
  const navPath = rootPrefix ? (rootPrefix + 'navbar.html') : 'navbar.html';
  HTMLInclude.loadComponent('navbar-container', navPath)
    .catch(error => {
      console.error('Error loading navbar:', error);
    });
});
