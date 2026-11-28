package expo.modules.ipv4first

import android.content.Context
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

/** Encontrado pelo autolinking do Expo (arquivo terminado em Package.kt). */
class Ipv4FirstPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> =
    listOf(Ipv4FirstApplicationLifecycleListener())
}
