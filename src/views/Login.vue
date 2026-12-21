<template>
  <div class="court-shell login-container">
    <div class="login-box">
      <div class="board">
        <div class="paint left"></div><div class="paint right"></div>
        <CourtBrand :company="companyLogin" />
        <h2>{{ companyLogin ? '公司篮球赛' : '日常与公司比赛' }}</h2>
      </div>
      <el-radio-group v-if="!companyLogin" v-model="destination" class="workspace-picker">
        <el-radio-button value="/dashboard">日常比赛</el-radio-button>
        <el-radio-button value="/company">公司比赛</el-radio-button>
      </el-radio-group>
      <el-form :model="loginForm" :rules="rules" ref="loginFormRef" class="login-form">
        <el-form-item prop="username">
          <el-input 
            v-model="loginForm.username" 
            prefix-icon="User"
            placeholder="用户名">
          </el-input>
        </el-form-item>
        <el-form-item prop="password">
          <el-input 
            v-model="loginForm.password" 
            prefix-icon="Lock"
            type="password" 
            placeholder="密码"
            @keyup.enter="handleLogin">
          </el-input>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" class="login-button" @click="handleLogin" :loading="loading">
            登录
          </el-button>
        </el-form-item>
      </el-form>
      <el-button link type="primary" @click="router.push(destination === '/company' ? '/company/history' : '/match-history')">查看历史比分（免登录）</el-button>
    </div>
  </div>
</template>

<script setup>
import CourtBrand from '../components/CourtBrand.vue'
import { ref, reactive, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()
const route = useRoute()
const companyLogin = computed(() => route.query.redirect === '/company')
const destination = ref(companyLogin.value ? '/company' : '/dashboard')
watch(companyLogin, value => { destination.value = value ? '/company' : '/dashboard' })
const loginFormRef = ref(null)
const loading = ref(false)

const loginForm = reactive({
  username: '',
  password: ''
})

const rules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码长度不能小于6位', trigger: 'blur' }
  ]
}

const handleLogin = () => {
  if (loginFormRef.value) {
    loginFormRef.value.validate((valid) => {
      if (valid) {
        loading.value = true
        
        // Hardcoded credentials check
        if (loginForm.username === 'hotshot' && loginForm.password === 'hotshot123456') {
          setTimeout(() => {
            localStorage.setItem('isAuthenticated', 'true')
            router.push(destination.value)
            loading.value = false
          }, 800)
        } else {
          setTimeout(() => {
            ElMessage.error('用户名或密码错误')
            loading.value = false
          }, 800)
        }
      }
    })
  }
}
</script>

<style scoped>
.login-container { display:grid; place-items:center; padding:16px; }
.login-box { width:min(100%,380px); background:white; padding:0 24px 24px; border-radius:16px; border:1px solid var(--line); text-align:center; box-shadow:0 12px 36px #18202d0c; }
.login-box .board { margin:0 -24px 22px; display:flex; flex-direction:column; gap:8px; padding:30px 0; border-radius:16px 16px 0 0; }
.login-box .brand { font-size:23px; }
h2 { display:block; margin:0; font-size:14px; font-weight:400; color:#d4dce9; }
h2::before { content:none; }
.login-form { margin-top:20px; }
.login-button { width:100%; min-height:40px; }
.login-box :deep(.el-input__wrapper) { min-height:42px; }
</style>
