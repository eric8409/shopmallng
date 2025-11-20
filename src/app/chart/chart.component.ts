import { Component, OnInit, ViewChild, ElementRef, OnDestroy, AfterViewInit } from '@angular/core';
import Chart from 'chart.js/auto';
import { Subscription } from 'rxjs';
// 確保您有這兩個服務，且路徑正確
import { ProductService } from '../services/product.service';
import { OrderService, DailyQuantity } from '../services/order.service';
import { HttpParams } from '@angular/common/http';
// 確保您已安裝 chartjs-plugin-datalabels (npm install chartjs-plugin-datalabels)
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { TooltipItem } from 'chart.js';

// 產品介面
interface Product {
  product_Name: string;
  stock: number;
}

// 註冊 DataLabels 外掛到 Chart.js
Chart.register(ChartDataLabels);

@Component({
  selector: 'app-chart',
  templateUrl: './chart.component.html', // 確保 HTML 中有三個 canvas 元素
  styleUrls: ['./chart.component.css']
})
export class ChartComponent implements OnInit, OnDestroy, AfterViewInit {
  // ViewChild 引用三個不同的 Canvas 元素
  @ViewChild('stockChartCanvas') private chartRef!: ElementRef;
  private stockChart: Chart<'bar'> | undefined;
  @ViewChild('categoryPieChartCanvas') private pieChartRef!: ElementRef;
  private categoryPieChart: Chart<'pie'> | undefined;
  @ViewChild('orderHistoryChartCanvas') private orderHistoryChartRef!: ElementRef;
  private orderHistoryChart: Chart<'line'> | undefined;

  private productsSubscription!: Subscription;
  private ordersSubscription!: Subscription;
  items: Product[] = []; // 用於庫存數據
  orderData: DailyQuantity[] = []; // 用於每日訂單數據

  constructor(
    private productService: ProductService,
    private orderService: OrderService // 注入訂單服務
  ) {}

  ngOnInit(): void {}

  ngAfterViewInit(): void {
    // 組件視圖初始化完成後，加載所有數據並繪製圖表
    this.loadAllProductsAndDrawChart();
    this.loadOrderHistoryAndDrawChart();
  }

  // === 庫存相關邏輯 ===
  loadAllProductsAndDrawChart(): void {
    let params = new HttpParams()
      .set('orderBy', 'stock')
      .set('sort', 'desc')
      .set('limit', '1000');

    this.productsSubscription = this.productService.getProductsWithParams(params).subscribe(
      (response: any) => {
        this.items = response.results as Product[];
        this.drawStockBarChart();
        this.drawCategoryPieChart();
      },
      (error: any) => {
        console.error('獲取商品資料發生錯誤：', error);
      }
    );
  }

  // === 訂單相關邏輯 ===
  loadOrderHistoryAndDrawChart(): void {
    this.ordersSubscription = this.orderService.getDailyQuantities().subscribe(
      // 解決 TS7006 錯誤：明確指定 data 類型
      (data: DailyQuantity[]) => {
        this.orderData = data;
        this.drawOrderLineChart();
      },
      // 解決 TS7006 錯誤：明確指定 error 類型
      (error: any) => {
        console.error('獲取訂單資料發生錯誤:', error);
      }
    );
  }

  // 輔助函數：生成顏色陣列
  private generateChartColors(dataLength: number): string[] {
    const colors = [];
    for (let i = 0; i < dataLength; i++) {
      colors.push(`hsl(${i * (360 / dataLength)}, 70%, 50%)`);
    }
    return colors;
  }

  // 繪製長條圖的方法
  drawStockBarChart(): void {
    if (this.stockChart) { this.stockChart.destroy(); }
    const labels = this.items.map(item => item.product_Name);
    const data = this.items.map(item => item.stock);
    const ctx = this.chartRef.nativeElement.getContext('2d');
    const colors = this.generateChartColors(this.items.length);

    this.stockChart = new Chart(ctx, {
      type: 'bar',
      data: { labels: labels, datasets: [{ label: '商品庫存數量', data: data, backgroundColor: colors, borderColor: colors, borderWidth: 1 }] },
      options: {
        responsive: true, aspectRatio: 1.5,
        plugins: {
          title: { display: true, text: '所有商品庫存總覽' },
          tooltip: {
            callbacks: {
              title: function(context: TooltipItem<'bar'>[]) { return context[0].label; },
              label: function(context: TooltipItem<'bar'>) {
                let label = context.dataset.label || '';
                if (label) { label += ': '; }
                if (context.parsed.y !== null) { label += context.parsed.y + ' 件'; }
                return label;
              }
            }
          },
          datalabels: { display: false }
        },
        scales: { x: { type: 'category' } }
      }
    });
  }

  // 繪製圓餅圖的方法
  drawCategoryPieChart(): void {
    if (this.categoryPieChart) { this.categoryPieChart.destroy(); }
    const labels = this.items.map(item => item.product_Name);
    const data = this.items.map(item => item.stock) as number[];
    const ctx = this.pieChartRef.nativeElement.getContext('2d');
    const colors = this.generateChartColors(labels.length);

    this.categoryPieChart = new Chart(ctx, {
      type: 'pie',
      data: { labels: labels, datasets: [{ label: '商品數量', data: data, backgroundColor: colors, hoverOffset: 4 }] },
      options: {
        plugins: {
          legend: { position: 'top', },
          title: { display: true, text: '各種水果商品數量分佈圓餅圖' },
          tooltip: {
            callbacks: {
              title: function(context: TooltipItem<'pie'>[]) { return context[0].label; },
              label: function(context: TooltipItem<'pie'>) {
                const total = (context.dataset.data as number[]).reduce((acc, current) => acc + current, 0);
                const value = context.parsed;
                const percentage = ((value / total) * 100).toFixed(2) + '%';
                return context.label + ': ' + context.parsed + ' 件 (' + percentage + ')';
              }
            }
          },
          datalabels: {
            formatter: (value, context) => {
              // 解決類型推斷問題，明確聲明類型
              const datasetData = context.chart.data.datasets[0].data as number[];
              const total = datasetData.reduce((sum, currentValue) => sum + currentValue, 0);
              const percentage = ((value / total) * 100).toFixed(1) + '%';
              return percentage;
            },
            color: '#fff', font: { weight: 'bold', size: 14 }, anchor: 'center',
          }
        }
      }
    });
  }

  // 繪製折線圖的方法
  drawOrderLineChart(): void {
    if (this.orderHistoryChart) { this.orderHistoryChart.destroy(); }

    // 從後端數據中提取日期作為標籤，數量作為數據
    const labels = this.orderData.map(item => new Date(item.create_date).toLocaleDateString());
    const data = this.orderData.map(item => item.quantity);

    const ctx = this.orderHistoryChartRef.nativeElement.getContext('2d');

    this.orderHistoryChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: '每日訂單總數量',
          data: data,
          borderColor: 'rgba(255, 99, 132, 1)',
          backgroundColor: 'rgba(255, 99, 132, 0.2)',
          fill: true,
          tension: 0.4 // 使線條更平滑
        }]
      },
      options: {
        responsive: true,
        plugins: {
          title: { display: true, text: '每日購買數量趨勢圖' },
          datalabels: { display: false } // 折線圖通常不需要顯示數據標籤
        },
        scales: {
          x: { title: { display: true, text: '日期' }, type: 'category' },
          y: { title: { display: true, text: '數量' }, beginAtZero: true }
        }
      }
    });
  }


  ngOnDestroy(): void {
    // 銷毀所有圖表實例以釋放記憶體
    if (this.stockChart) { this.stockChart.destroy(); }
    if (this.categoryPieChart) { this.categoryPieChart.destroy(); }
    if (this.orderHistoryChart) { this.orderHistoryChart.destroy(); }

    // 取消所有訂閱
    if (this.productsSubscription) { this.productsSubscription.unsubscribe(); }
    if (this.ordersSubscription) { this.ordersSubscription.unsubscribe(); }
  }
}
