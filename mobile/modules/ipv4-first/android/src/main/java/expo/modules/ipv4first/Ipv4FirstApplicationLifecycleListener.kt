package expo.modules.ipv4first

import android.app.Application
import com.facebook.react.modules.network.OkHttpClientProvider
import expo.modules.core.interfaces.ApplicationLifecycleListener
import java.net.Inet4Address
import java.net.InetAddress
import java.util.concurrent.TimeUnit
import okhttp3.Dns

/**
 * O fetch do React Native no Android usa um OkHttp sem tempo limite de conexão e que tenta os
 * endereços na ordem do DNS (IPv6 primeiro). Em redes com IPv6 quebrado (a rota não chega ao
 * destino), a conexão fica parada até o app desistir, enquanto o navegador cai para IPv4 sozinho.
 *
 * Aqui o cliente passa a tentar IPv4 antes de IPv6 e desiste de um endereço depois de 10 s,
 * seguindo para o próximo. O resto (cookies, cache) continua igual ao padrão do React Native.
 */
internal object Ipv4FirstDns : Dns {
  override fun lookup(hostname: String): List<InetAddress> =
    Dns.SYSTEM.lookup(hostname).sortedBy { if (it is Inet4Address) 0 else 1 }
}

class Ipv4FirstApplicationLifecycleListener : ApplicationLifecycleListener {
  override fun onCreate(application: Application) {
    OkHttpClientProvider.setOkHttpClientFactory {
      OkHttpClientProvider.createClientBuilder(application)
        .dns(Ipv4FirstDns)
        .connectTimeout(10, TimeUnit.SECONDS)
        .build()
    }
  }
}
