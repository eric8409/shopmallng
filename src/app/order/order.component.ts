import {Component, OnInit} from '@angular/core';
import { OrderService } from '../services/order.service';
import {NgForm} from "@angular/forms";
import {Router} from "@angular/router";
import { ActivatedRoute } from '@angular/router';
import {CartService} from "../services/cart.service";
import { ProductService } from '../services/product.service';
import {AuthService} from "../services/auth.service";


// ... 定義 interfaces (CartItem, OrderPayload, OrderHistoryItem) 參考上一個回覆 ...
interface OrderItem { productId: number; quantity: number; }
interface OrderPayload { buyItemList: OrderItem[]; }
interface OrderHistoryItem { /* ... */ }


@Component({
  selector: 'app-order',
  templateUrl: './order.component.html',
  styleUrl: './order.component.css'
})
export class OrderComponent implements OnInit {

  serverData: any;
  flattenedData: any[] = [];
  isLoading: boolean = false;
  selectedItemIndex: number | null = null;
  selectedOrderId: number | null = null;

  // *** 解決 TS2551 錯誤的關鍵新增：宣告 selectedItem 屬性 ***
  selectedItem: any | null = null;

  // 1. 定義用來收集單一購物項目的模型
  newOrderItem = {
    productId: null,
    quantity: null
  };

  // 2. 定義用來儲存所有購物項目的陣列
  buyItemList: any[] = [];

  // 在此宣告 displayedColumns 變數
  displayedColumns: string[] = [
    'order_id',
    'user_id',
    'totalAmount',
    'create_date',
  ];

  currentUserId: number | null = null;
  currentProductImageUrl: string | null = null;
  currentProductName: string | null = null;

  constructor(private orderService: OrderService, private router: Router, protected cartService: CartService, private productService: ProductService, private authService: AuthService) {
  }

  ngOnInit(): void {
    this.currentUserId = this.authService.getCurrentUserId();

    if (this.currentUserId) {
      console.log('OrderComponent: 使用者 ID 為', this.currentUserId);
      this.getOrder();
    } else {
      console.error('OrderComponent: 未找到使用者 ID，導向登入');
      this.router.navigate(['/login']);
    }
  }

  // --- 新增的功能：從購物車載入 ---
  loadCartItemsFromService(): void {
    const cartItems = this.cartService.getItems();
    let itemsAddedCount = 0;

    if (cartItems.length > 0) {
      cartItems.forEach((cartItem: any) => {
        const formattedItem = {
          productId: cartItem.product_Id,
          quantity: cartItem.quantity,
          product_Name: cartItem.product_Name,
          image_url: cartItem.image_url
        };
        this.buyItemList.push(formattedItem);
        itemsAddedCount++;
      });
      this.newOrderItem = { productId: null!, quantity: null! };
      alert(`已從購物車累加載入 ${itemsAddedCount} 項商品，並已清空購物車。`);
    } else {
      alert('購物車服務中目前沒有商品。');
    }
  }


  onProductIdChange(productId: number): void {
    this.currentProductImageUrl = null;
    this.currentProductName = null;
    if (productId && productId > 0) {
      this.productService.getProductById(productId).subscribe({
        next: (productDetails) => {
          this.currentProductImageUrl = productDetails.image_url;
          this.currentProductName = productDetails.product_Name;
        },
        error: (error) => {
          console.error('無法獲取商品圖片:', error);
          this.currentProductImageUrl = null;
          this.currentProductName = null;
        }
      });
    }
  }

  // *** 新增：處理上方列表點擊事件的方法 (實現點擊特效) ***
  selectItem(index: number): void {
    this.selectedItemIndex = (this.selectedItemIndex === index) ? null : index;
  }


  // 4. 新增一個方法來添加項目到購物車清單
  addItemToList() {
    if (this.newOrderItem.productId && this.newOrderItem.quantity && this.currentProductImageUrl && this.currentProductName) {
      const fullItem = {
        productId: this.newOrderItem.productId,
        quantity: this.newOrderItem.quantity,
        product_Name: this.currentProductName,
        image_url: this.currentProductImageUrl
      };
      this.buyItemList.push(fullItem);
      this.newOrderItem = { productId: null!, quantity: null! };
      this.currentProductImageUrl = null;
      this.currentProductName = null;
      this.selectedItemIndex = null;
    } else {
      alert('請輸入有效的商品 ID 和數量，並等待圖片資訊載入完成。');
    }
  }


  // 新增一個方法來刪除列表中的指定項目
  removeItemFromOrderList(index: number): void {
    if (index > -1) {
      this.buyItemList.splice(index, 1);
      if (this.selectedItemIndex === index) {
        this.selectedItemIndex = null;
      } else if (this.selectedItemIndex !== null && this.selectedItemIndex > index) {
        this.selectedItemIndex--;
      }
    }
  }

  // 5. 修改 onSubmit() 方法來發送正確格式的資料
  onSubmit(message?: string) {
    if (this.buyItemList.length === 0) {
      alert('請至少加入一個購物項目！');
      return;
    }
    const cleanBuyItemList = this.buyItemList.map((item: any) => {
      return {
        productId: item.productId || item.product_Id,
        quantity: item.quantity
      };
    });
    const payload = {
      buyItemList: cleanBuyItemList
    };
    this.orderService.postOrder(this.currentUserId, payload).subscribe(
      response => {
        confirm('購買成功!!! 訂單序號：' + response.order_id);
        this.buyItemList = [];
        this.selectedItemIndex = null;
        this.getOrder();
      },
      error => {
        console.error('訂單建立失敗:', error);
      }
    );
  }

  resetForm(myForm: NgForm) {
    myForm.resetForm();
    this.buyItemList = [];
    this.selectedItemIndex = null;
  }


  // *** 新增：處理下方表格點擊事件的方法 (如果不需要點擊功能，可以移除此方法) ***
  selectOrder(orderId: number): void {
    this.selectedOrderId = (this.selectedOrderId === orderId) ? null : orderId;
  }

  // *** 您原始碼中造成錯誤的部分，現在已可運作 ***
  handleRowClick(row: any): void {
    this.selectedItem = (this.selectedItem === row) ? null : row;
    // ...
  }


  getOrder() {
    this.isLoading = true;
    this.orderService.getIOrderById(this.currentUserId).subscribe({
      next: (response) => {
        if (response && response.results) {
          this.flattenAndDisplay(response.results);
        } else {
          this.flattenedData = [];
        }
        this.isLoading = false;
      },
      error: (error) => {
        this.flattenedData = [];
        console.error('API call failed:', error);
        this.isLoading = false;
      }
    });
  }

  flattenAndDisplay(results: any[]) {
    this.flattenedData = [];
    this.selectedOrderId = null;

    results.forEach(order => {
      if (order.orderItemList && order.orderItemList.length > 0) {
        order.orderItemList.forEach((item: any) => {
          this.flattenedData.push({
            order_id: order.order_id,
            user_id: order.user_id,
            totalAmount: order.totalAmount,
            create_date: order.create_date,
            item_id: item.order_item_id,
            productName: item.product_Name,
            quantity: item.quantity,
            price: item.amount
          });
        });
      } else {
        this.flattenedData.push({
          order_id: order.order_id,
          user_id: order.user_id,
          totalAmount: order.totalAmount,
          create_date: order.create_date,
          item_id: 'N/A',
          productName: 'N/A',
          quantity: 'N/A',
          price: 'N/A'
        });
      }
    });
  }
}
