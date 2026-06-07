const YIELD_RATES = {
  3: 7,
  7: 12,
  14: 22,
  30: 45,
  90: 75,
  180: 105,
  360: 136
};

function formatNumber(num) {
  return num.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

function updateStakingInfo() {
  const amount = parseFloat(document.getElementById('stakeAmount').value) || 0;
  const days = parseInt(document.getElementById('stakeDuration').value);
  const rate = YIELD_RATES[days];
  const yieldAmount = amount * rate / 100;
  const points = amount / 1000;

  document.getElementById('yieldAmount').textContent = formatNumber(yieldAmount);
  document.getElementById('dividendPoints').textContent = formatNumber(points);
}

function initStaking() {
  const amountInput = document.getElementById('stakeAmount');
  const durationSelect = document.getElementById('stakeDuration');
  const maxBtn = document.getElementById('maxBtn');
  const stakeBtn = document.getElementById('stakeBtn');

  amountInput.addEventListener('input', updateStakingInfo);
  durationSelect.addEventListener('change', updateStakingInfo);

  maxBtn.addEventListener('click', async () => {
    if (!tokenContract || !userAddress) return;
    try {
      await refreshBalance();
      amountInput.value = ethers.formatUnits(tokenBalanceRaw, tokenDecimals);
      updateStakingInfo();
    } catch (err) {
      console.error(err);
    }
  });

  stakeBtn.addEventListener('click', async () => {
    const amountStr = amountInput.value.trim();
    if (!amountStr || parseFloat(amountStr) <= 0) return;

    stakeBtn.disabled = true;
    stakeBtn.textContent = '处理中...';

    try {
      await stakeTokens(amountStr);
      amountInput.value = '';
      updateStakingInfo();
      await refreshBalance();
    } catch (err) {
      if (err.code !== 4001 && err.code !== 'ACTION_REJECTED') {
        console.error(err);
      }
    } finally {
      stakeBtn.disabled = !userAddress;
      stakeBtn.textContent = '质押';
    }
  });

  updateStakingInfo();
}

function initNav() {
  const links = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('.section');
  const stakingEl = document.getElementById('staking');

  const setActive = (id) => {
    links.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === '#' + id);
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        setActive(entry.target.id);
      });
    },
    { rootMargin: '-10% 0px -60% 0px' }
  );

  sections.forEach((section) => observer.observe(section));
  if (stakingEl) observer.observe(stakingEl);

  links.forEach((link) => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href === '#staking') {
        e.preventDefault();
        stakingEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActive('staking');
      }
    });
  });
}

function initCopy() {
  document.querySelectorAll('.btn-copy').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
        btn.classList.add('copied');
        setTimeout(() => btn.classList.remove('copied'), 2000);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        btn.classList.add('copied');
        setTimeout(() => btn.classList.remove('copied'), 2000);
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initWallet();
  initStaking();
  initNav();
  initCopy();
});
