const charts = {};
const marketCoins = Object.keys(coins).map(c => c + "USDT");
const priceTable = document.getElementById("price-table");
const uid = getOrCreateUID();

// Fetch and display live market + user balances
async function fetchMarketData() {
  const balances = getUserBalances(uid);

  for (let symbol of marketCoins) {
    try {
      const res = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);
      const data = await res.json();

      const coinSymbol = symbol.replace("USDT","");
      const coin = coins[coinSymbol];
      if(!coin) continue;

      const price = parseFloat(data.lastPrice) || 0;
      const change = parseFloat(data.priceChangePercent) || 0;
      const arrow = change >= 0 ? "⬆️" : "⬇️";
      const color = change >= 0 ? "lime" : "red";
      const usdValue = (balances[coinSymbol] || 0) * price;

      // Row in table
      let tr = document.getElementById(`row-${coinSymbol}`);
      if(!tr){
        tr = document.createElement("tr");
        tr.id = `row-${coinSymbol}`;
        tr.innerHTML = `
          <td><img src="${coin.logo}" width="20"> ${coinSymbol}</td>
          <td id="price-${coinSymbol}">$${price.toFixed(2)}</td>
          <td id="change-${coinSymbol}" style="color:${color}">${arrow} ${Math.abs(change).toFixed(2)}%</td>
          <td><canvas id="chart-${coinSymbol}" width="100" height="30"></canvas></td>
        `;
        priceTable.appendChild(tr);

        // Chart
        const klinesRes = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1m&limit=10`);
        const klines = await klinesRes.json();
        const prices = klines.map(k => parseFloat(k[4]));

        const ctx = document.getElementById(`chart-${coinSymbol}`).getContext("2d");
        charts[coinSymbol] = new Chart(ctx, {
          type: "line",
          data: { labels: prices.map((_,i)=>i+1), datasets:[{data: prices, borderColor: color, borderWidth:1, pointRadius:0, fill:false, tension:0.3}] },
          options: { responsive:false, plugins:{legend:{display:false},tooltip:{enabled:true,callbacks:{label: ctx=>`$${ctx.raw.toFixed(2)}`}}}, scales:{x:{display:false},y:{display:false}} }
        });

      } else {
        // Update dynamic fields
        document.getElementById(`price-${coinSymbol}`).textContent = `$${price.toFixed(2)}`;
        const changeEl = document.getElementById(`change-${coinSymbol}`);
        changeEl.style.color = color;
        changeEl.textContent = `${arrow} ${Math.abs(change).toFixed(2)}%`;

        if(charts[coinSymbol]){
          const data = charts[coinSymbol].data.datasets[0].data;
          data.push(price);
          if(data.length > 10) data.shift();
          charts[coinSymbol].data.labels = data.map((_,i)=>i+1);
          charts[coinSymbol].update();
        }
      }
    } catch(err){
      console.error("Error fetching", symbol, err);
      // Ensure row exists even if fetch fails
      const coinSymbol = symbol.replace("USDT","");
      if(!document.getElementById(`row-${coinSymbol}`)){
        const tr = document.createElement("tr");
        tr.id = `row-${coinSymbol}`;
        tr.innerHTML = `
          <td><img src="${coins[coinSymbol].logo}" width="20"> ${coinSymbol}</td>
          <td>$0.00</td>
          <td style="color:gray">N/A</td>
          <td></td>
        `;
        priceTable.appendChild(tr);
      }
    }
  }
}

// Initial fetch + refresh every 10 seconds
fetchMarketData();
setInterval(fetchMarketData, 10000);
