import { Component } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';

import './style/base.css';
import './style/home.css';
import './style/product.css';
import './style/stories.css';
import './style/desktop.css';
import './style/editorial.css';
import App from './App.tsx';

class Boundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    const en=document.documentElement.lang==='en';
    return this.state.failed?<main className="center-view container"><div className="processing-card">
      <h1>{en?'The interface stopped responding':'Интерфейс перестал отвечать'}</h1>
      <p>{en?'Reload the tab to start a new session.':'Перезагрузи вкладку, чтобы начать новый сеанс.'}</p>
      <button className="button primary" onClick={()=>location.reload()}>{en?'Reload':'Перезагрузить'}</button>
    </div></main>:this.props.children;
  }
}
createRoot(document.getElementById('root')!).render(<Boundary><App/></Boundary>);
if(import.meta.env.PROD&&!window.wrappedNative&&'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(new URL('sw.js',document.baseURI)).catch(()=>{});
}
