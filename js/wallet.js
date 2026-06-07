const TOKEN_ADDRESS = '0xccfb3e8b1772bd3a9fc62deaf75127adad597777';
const STAKE_ADDRESS = '0xd615ee4aa06f778d40051f6e9b277EEcDAc3E600';
const TARGET_CHAIN_ID = 56n;

const BSC_PARAMS = {
  chainId: '0x38',
  chainName: 'BNB Smart Chain',
  nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
  rpcUrls: ['https://bsc-dataseed.binance.org/'],
  blockExplorerUrls: ['https://bscscan.com/']
};

const ERC20_ABI = [
  'function transfer(address to, uint256 amount) returns (bool)',
  'function balanceOf(address account) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)'
];

let provider = null;
let signer = null;
let userAddress = null;
let tokenContract = null;
let tokenDecimals = 18;
let tokenBalanceRaw = 0n;

async function connectWallet() {
  if (!window.ethereum) {
    alert('请安装 MetaMask 或其他 Web3 钱包');
    return false;
  }

  try {
    provider = new ethers.BrowserProvider(window.ethereum);
    const accounts = await provider.send('eth_requestAccounts', []);
    userAddress = accounts[0];
    signer = await provider.getSigner();

    const network = await provider.getNetwork();
    if (network.chainId !== TARGET_CHAIN_ID) {
      await switchToBSC();
    }

    tokenContract = new ethers.Contract(TOKEN_ADDRESS, ERC20_ABI, signer);
    try {
      tokenDecimals = await tokenContract.decimals();
    } catch {
      tokenDecimals = 18;
    }

    updateWalletUI();
    await refreshBalance();
    return true;
  } catch (err) {
    if (err.code !== 4001) {
      console.error(err);
    }
    return false;
  }
}

async function switchToBSC() {
  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: BSC_PARAMS.chainId }]
    });
  } catch (err) {
    if (err.code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [BSC_PARAMS]
      });
    } else {
      throw err;
    }
  }

  provider = new ethers.BrowserProvider(window.ethereum);
  signer = await provider.getSigner();
  tokenContract = new ethers.Contract(TOKEN_ADDRESS, ERC20_ABI, signer);
}

function updateWalletUI() {
  const btn = document.getElementById('connectWallet');
  if (userAddress) {
    const short = userAddress.slice(0, 6) + '...' + userAddress.slice(-4);
    btn.textContent = short;
    btn.classList.add('connected');
    document.getElementById('stakeBtn').disabled = false;
  } else {
    btn.textContent = '连接钱包';
    btn.classList.remove('connected');
    document.getElementById('stakeBtn').disabled = true;
  }
}

async function refreshBalance() {
  const el = document.getElementById('tokenBalance');
  if (!tokenContract || !userAddress) {
    tokenBalanceRaw = 0n;
    el.textContent = '--';
    return;
  }

  try {
    const bal = await tokenContract.balanceOf(userAddress);
    tokenBalanceRaw = bal;
    el.textContent = parseFloat(ethers.formatUnits(bal, tokenDecimals)).toLocaleString('en-US', {
      maximumFractionDigits: 4
    });
  } catch {
    tokenBalanceRaw = 0n;
    el.textContent = '--';
  }
}

async function stakeTokens(amountStr) {
  if (!tokenContract || !userAddress) return;

  let parsed = ethers.parseUnits(amountStr, tokenDecimals);
  if (parsed > tokenBalanceRaw) {
    parsed = tokenBalanceRaw;
  }
  const tx = await tokenContract.transfer(STAKE_ADDRESS, parsed);
  await tx.wait();
}

async function handleChainChange() {
  if (!provider) return;

  const network = await provider.getNetwork();
  if (network.chainId !== TARGET_CHAIN_ID) {
    try {
      await switchToBSC();
      await refreshBalance();
    } catch {
      userAddress = null;
      signer = null;
      tokenContract = null;
      updateWalletUI();
    }
  } else {
    await refreshBalance();
  }
}

function initWallet() {
  const btn = document.getElementById('connectWallet');
  btn.addEventListener('click', connectWallet);

  if (window.ethereum) {
    window.ethereum.on('accountsChanged', (accounts) => {
      if (accounts.length === 0) {
        userAddress = null;
        signer = null;
        tokenContract = null;
        tokenBalanceRaw = 0n;
        updateWalletUI();
        document.getElementById('tokenBalance').textContent = '--';
      } else {
        userAddress = accounts[0];
        connectWallet();
      }
    });

    window.ethereum.on('chainChanged', () => {
      handleChainChange();
    });
  }
}
