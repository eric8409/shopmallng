import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DataService } from '../services/data.service';
import { NgForm, FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { AuthService } from "../services/auth.service";
import { RegisterComponent } from '../register/register.component'; // 匯入子組件
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    RegisterComponent // 加入 RegisterComponent
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  formData = { email: '', password: '' };
  constructor(private dataService: DataService, private router: Router, private authService: AuthService) {}
  onSubmit() {
    this.dataService.loginData(this.formData).subscribe(
      response => {
        alert('登入成功!!!');
        localStorage.setItem('access_token', response.access_token);
        this.authService.setUserId(response.user_id);
        this.router.navigate(['/home']);
        console.log('Data posted successfully', response);
      },
      error => {
        alert('登入失敗');
        console.error('Error posting data', error);
      }
    );
  }
  resetForm(form: NgForm): void {
    form.reset();
  }
}
