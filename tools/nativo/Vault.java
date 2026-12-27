package com.hermes.finanzas;

import android.security.keystore.KeyGenParameterSpec;
import android.util.Base64;
import java.nio.charset.Charset;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Llave AES-256 del Android Keystore: nunca sale del telefono (ni en copias), solo cifra y descifra aqui. */
public final class Vault {
  private static final String ALIAS = "hermes.vault";
  private static final Charset UTF8 = Charset.forName("UTF-8");

  private static SecretKey key(boolean create) throws Exception {
    KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
    ks.load(null);
    if (ks.containsAlias(ALIAS)) return (SecretKey) ks.getKey(ALIAS, null);
    if (!create) return null;
    KeyGenerator g = KeyGenerator.getInstance("AES", "AndroidKeyStore");
    // 3 = PURPOSE_ENCRYPT | PURPOSE_DECRYPT
    g.init(new KeyGenParameterSpec.Builder(ALIAS, 3)
        .setBlockModes("GCM").setEncryptionPaddings("NoPadding").setKeySize(256).build());
    return g.generateKey();
  }

  public static String seal(String plain) {
    try {
      SecretKey k = key(true);
      Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
      c.init(Cipher.ENCRYPT_MODE, k);
      byte[] iv = c.getIV();
      byte[] ct = c.doFinal(plain.getBytes(UTF8));
      byte[] out = new byte[1 + iv.length + ct.length];
      out[0] = (byte) iv.length;
      System.arraycopy(iv, 0, out, 1, iv.length);
      System.arraycopy(ct, 0, out, 1 + iv.length, ct.length);
      return Base64.encodeToString(out, Base64.NO_WRAP);
    } catch (Throwable e) {
      return "";
    }
  }

  public static String open(String sealed) {
    try {
      SecretKey k = key(false);
      if (k == null) return "";
      byte[] in = Base64.decode(sealed, Base64.NO_WRAP);
      int n = in[0] & 0xff;
      if (n < 12 || n > 16 || in.length < 1 + n + 16) return "";
      Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
      c.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(128, in, 1, n));
      return new String(c.doFinal(in, 1 + n, in.length - 1 - n), UTF8);
    } catch (Throwable e) {
      return "";
    }
  }
}
